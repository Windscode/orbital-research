/** A data endpoint may reply successfully with an empty body or an HTML fallback. */
export async function readDownload(response:Response,href:string){
 if(!response.ok)throw new Error('服务器未返回所需文件（HTTP '+response.status+'）。');
 if(response.status===204||response.status===205)throw new Error('服务器返回了空文件。');
 const type=response.headers.get('content-type')?.split(';')[0].trim().toLowerCase();
 if(type==='text/html'&&!/\.html?(?:$|[?#])/i.test(href))throw new Error('服务器返回了网页，所需的数据文件未送达。');
 const file=await response.blob();
 if(!file.size)throw new Error('收到的文件大小为零。');
 return file;
}
