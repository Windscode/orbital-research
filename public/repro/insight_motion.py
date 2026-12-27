"""Independent S0173a reference for ORBITAL, off-line.

Run in a directory with s0173a.mseed, elyse.station.xml, s0173a.quakeml.xml
and reference.json from the station kit, or pass --data DIR.
Requires Python 3.11+ and pip install obspy==1.5.2 numpy.
The site implements the transfer, rotations and FFT separately in TypeScript.

Source and attribution: InSight Mars SEIS Data Service (2019),
https://doi.org/10.18715/SEIS.INSIGHT.XB_2016 (CC BY 4.0).
Marsquake Service catalogue, DOI 10.12686/a21. Times use the preferred
origin of this specific archived QuakeML, not the older catalogue paper.
"""
from argparse import ArgumentParser
from hashlib import sha256
from io import BytesIO
from pathlib import Path
import json

import numpy as np
import obspy
from obspy.signal.rotate import rotate2zne

NFFT = 16384
RATE = 20
AXES = ('BHU','BHV','BHW')
# Cosine shoulders; inner corners follow the bands discussed with
# Clinton et al. 2021 Fig 8 (S0173a), and Zenhäusern et al. Fig S4.
BANDS = {'low': [.11, .167, .5, .62], 'high': [.20, .30, 1., 1.2]}
START = obspy.UTCDateTime('2019-05-23T02:21:00Z')
GRID = np.arange(1,9600) / RATE

def inputs(folder):
    original = json.loads((folder/'reference.json').read_text(encoding='utf8'))
    digest = {k:sha256((folder/k).read_bytes()).hexdigest() for k in original['source_sha256']}
    if digest != original['source_sha256']:
        raise ValueError('Different source files')
    times, counts = {k:[] for k in AXES}, {k:[] for k in AXES}
    blob = (folder/'s0173a.mseed').read_bytes()
    # Read each 512 B record separately. Reading the merged stream discards
    # variations in the sampling instants printed on individual records.
    for i in range(0,len(blob),512):
        tr, = obspy.read(BytesIO(blob[i:i+512]),format='MSEED')
        code = tr.stats.channel
        if tr.stats.sampling_rate != RATE: raise ValueError('Wrong rate')
        t0 = tr.stats.starttime - START
        times[code].extend(t0 + np.arange(tr.stats.npts)/RATE)
        counts[code].extend(tr.data)
    forms = []
    for k in AXES:
        item = original['channels'][k]
        t, y = np.array(times[k]), np.array(counts[k])
        expected = np.rint(t*1000).astype('<i8') + int(round(START.timestamp*1000))
        if sha256(expected.tobytes()).hexdigest()!=item['utc_milliseconds_i64le_sha256']:
            raise ValueError('Time tag mismatch')
        if sha256(y.astype('<i4').tobytes()).hexdigest()!=item['counts_i32le_sha256']:
            raise ValueError('Sample mismatch')
        if np.max(abs(np.diff(t)-1/RATE)) > .00101 or t[0]>GRID[0] or t[-1]<GRID[-1]:
            raise ValueError('Cannot interpolate this trace')
        forms.append(np.interp(GRID,t,y))
    quake, = obspy.read_events(str(folder/'s0173a.quakeml.xml'))
    chosen = quake.preferred_origin()
    picks = {a.phase:a.pick_id.get_referred_object().time-START for a in chosen.arrivals if a.phase in ('P','S')}
    if str(chosen.resource_id)!=original['preferred_origin']: raise ValueError('Changed origin')
    inv = obspy.read_inventory(str(folder/'elyse.station.xml'))
    chan = [inv.select(network='XB',station='ELYSE',location='02',channel=k,time=START)[0][0][0] for k in AXES]
    return chan, np.asarray(forms), picks, digest

def transfer(channel, freq):
    return channel.response.get_evalresp_response_for_frequencies(freq,output='VEL')

def coefficients(chan):
    result=[]
    for c in chan:
        r=c.response
        s=r.response_stages
        item={'axis':c.code,'dip':c.dip,'azimuth':c.azimuth,'sensitivity':r.instrument_sensitivity.value,
              'scale':s[0].normalization_factor*np.prod([l.stage_gain for l in s]),
              'poles':[[p.real,p.imag] for p in s[0].poles],
              'zeros':[[p.real,p.imag] for p in s[0].zeros],
              'fir':[{'rate':l.decimation_input_sample_rate,'values':[float(x) for x in l.numerator]} for l in s[2:]]}
        result.append(item)
    return result

def prepare(forms):
    # Linear fit over the full eight minutes, then a 24 s half-cosine at each end.
    trend=np.polyfit(GRID,forms.T,1)
    y=forms - np.outer(trend[0],GRID)-trend[1,:,None]
    time=np.minimum(GRID-GRID[0],GRID[-1]-GRID)
    taper=.5*(1-np.cos(np.pi*np.clip(time/24,0,1)))
    return np.fft.rfft(y*taper,n=NFFT)

def channels(spectra, chan, band, response):
    a,b,c,d=BANDS[band]
    f=np.fft.rfftfreq(NFFT,1/RATE)
    # Evaluate only in the taper and passband. Never divide at DC or near Nyquist.
    sel=(f>a)&(f<d)
    x=f[sel]
    windows=.5*(1-np.cos(np.pi*np.clip(np.minimum((x-a)/(b-a),(d-x)/(d-c)),0,1)))
    out=np.zeros_like(spectra)
    for i,s in enumerate(chan):
        h=transfer(s,x) if response=='full' else s.response.instrument_sensitivity.value
        out[i,sel]=spectra[i,sel]*windows/h*1e9
    uvw=np.fft.irfft(out,n=NFFT)[:,:len(GRID)]
    zne=rotate2zne(*[v for j,s in enumerate(chan) for v in (uvw[j],s.azimuth,s.dip)])
    return np.array(zne),uvw

def stats(zne,start,length):
    ok=(GRID>=start)&(GRID<start+length)
    z,n,e=zne[:,ok]
    eigval,vec=np.linalg.eigh(np.cov(np.array([n,e]),bias=True))
    direction=np.degrees(np.arctan2(vec[1,-1],vec[0,-1]))%180
    return {'angle':direction,'dominance':float(eigval[-1]/eigval.sum()),
            'samples':int(ok.sum()),'start':start,
            'peakZ':float(max(abs(z))),'rmsZ':float(np.sqrt(np.mean(z*z))),
            'rmsH':float(np.sqrt(np.mean(e*e+n*n)))}

def main():
    args=ArgumentParser(description=__doc__)
    args.add_argument('--data',type=Path,default=Path('.'))
    args.add_argument('--output',type=Path,default=Path('s0173a-response.json'))
    args.add_argument('--all',type=Path,help='Optional binary reference for all 230,376 corrected values and both rotations')
    opts=args.parse_args()
    chan,forms,picks,digest=inputs(opts.data)
    spectra=prepare(forms)
    cases={}
    freq=np.array([.1,.167,.3,.5,1.,1.2])
    def values(m): return np.asarray(m).tolist()
    response={k:[[z.real,z.imag] for z in transfer(c,freq)] for k,c in zip(AXES,chan)}
    dense=[]
    for band in BANDS:
        for mode in ('full','gain'):
            zne,uvw=channels(spectra,chan,band,mode)
            dense.extend([zne,uvw])
            name=band+'-'+mode
            case={}
            for phase,offset,duration in [('P',0,15),('S',0,15),('P',-60,15),('P',20,15),('P',0,30),('S',-2,8)]:
                result=stats(zne,picks[phase]+offset,duration)
                case[phase+str(offset)+'_'+str(duration)]=result
                print(name,phase,offset,duration,round(result['angle'],3),round(result['dominance'],4),round(result['peakZ'],4))
            case['sample']=[{'i':i,'zne':values(zne[:,i]),'uvw':values(uvw[:,i])} for i in [0,1,1024,2380,2400,2865,5692,5917,8192,9598]]
            cases[name]=case
    out={'sources':digest,'obspy':obspy.__version__,'numpy':np.__version__,
         'picks':picks,'bands':BANDS,'frequencies':values(freq),'transfer':response,
         'channel':coefficients(chan),'cases':cases}
    opts.output.write_text(json.dumps(out,allow_nan=False,ensure_ascii=False,indent=2)+'\n',encoding='utf8',newline='\n')
    if opts.all: np.array(dense).astype('<f8').tofile(opts.all)
if __name__=='__main__': main()
