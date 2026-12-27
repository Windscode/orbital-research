import { ArrowUpRight } from 'lucide-react'

export default function AboutResearch() {
  return (
    <>
      <span className="eyebrow">ORBITAL · 26</span>
      <h1>关于轨研</h1>
      <p className="reader-lead">
        这是一个个人航天仿真研究站。这里收录公开的工程资料、用公开数据复算的任务片段，以及开发
        AerospaceSimUE 过程中的一些研究记录。
      </p>
      <div className="reader-prose">
        <h2>从一次绕月飞行开始</h2>
        <p>
          探测器飞出月背，地面能马上收到信号吗？在
          <a href="#/lab?experiment=lro&t=6000">月球勘测轨道器的一段飞行</a>
          中，可以沿时间轴找出阳光重现和地心露出的两个时刻。接着试着改变月缘半径，看看这两个时刻移动多少。
        </p>
        <p>
          实验提供输入文件、计算约定和可下载的结果。研究笔记会写出哪些量来自任务产品，哪些量由模型给出。程序间的吻合只能检查计算过程，还需要单独考虑原始测量、几何假设和适用范围。
        </p>
        <h2>影像、实物与三维重建</h2>
        <p>
          首页月球由公开的月面纹理和地形数据重新绘制，采用固定时刻的光照。影像图鉴注明拍摄者或制作机构、处理方式和使用条件。档案馆分别提供本站搭建的结构示意、机构公开的可视化资产和外部模型入口。没有可靠出处的质量分布和内部布局保留为空缺或明确标为假设。
        </p>
        <h2>研究记录的时间</h2>
        <p>
          本版资料整理于 2026 年 12
          月。情报逐篇记录发布日期和核查时间，只有能确定到日的事件才进入事件日索引。任务预告、运行记录与后续修订可以在
          <a href="#/intelligence?view=missions&mission=bepicolombo">
            任务沿革
          </a>
          对照。本站不提供实时任务状态。
        </p>
        <p>
          <a href="#/project?section=architecture-study">个人项目</a>
          区分源码中可核查的实现、已有试验记录和独立编写的网页示例。公开演示使用的示例数据不能替代原程序的运行结果。
        </p>
        <h2>本地阅读记录</h2>
        <p>
          收藏、已读记录、研究方案进度和已保存的笔记留在当前浏览器。本次阅读足迹与未保存的笔记草稿留在当前标签页。本站没有接收笔记的服务。清除浏览器数据前可到
          <a href="#/knowledge">知识库</a>
          导出学习记录。恢复时只补入缺失的记录，已有笔记会保留。收藏列表单独保存。
        </p>
      </div>
      <div className="research-callout exercise">
        <span>开放资料</span>
        <p>
          <a
            href="https://github.com/Windscode/orbital-research"
            target="_blank"
            rel="noreferrer"
          >
            源码、复算说明和更新历史 <ArrowUpRight size={15} />
          </a>
        </p>
      </div>
    </>
  )
}
