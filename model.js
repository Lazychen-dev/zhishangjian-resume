const $ = (selector, root=document) => root.querySelector(selector)
const $$ = (selector, root=document) => [...root.querySelectorAll(selector)]
const esc = value => String(value ?? '').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]))
const templates = [
  ['classic','经典简约','#2c64dc'],['pure','极简留白','#27364b'],['jade','清新雅致','#098b7c'],
  ['formal','沉稳商务','#234175'],['plain','简洁线条','#8452b8'],['banner','活力橙光','#d56429']
]
const palette = ['#2c64dc','#27364b','#098b7c','#16a069','#8658d6','#e58126','#db4c54']
const fonts = {
  sans:['默认黑体','"PingFang SC","Microsoft YaHei","Noto Sans CJK SC",sans-serif'],
  modern:['现代黑体','"Helvetica Neue","Heiti SC","SimHei","Noto Sans SC",sans-serif'],
  song:['经典宋体','"Songti SC",SimSun,"Noto Serif CJK SC",serif'],
  kai:['优雅楷体','"Kaiti SC",KaiTi,STKaiti,serif']
}
const kinds={
  basic:['基本信息','user'],
  edu:['教育背景','edu','学校名称','专业及学历'],
  work:['工作经历','job','公司名称','职位名称'],
  project:['项目经历','folder','项目名称','担任角色'],
  skills:['专业技能','code'],
  intern:['实习经历','job','公司名称','实习岗位'],
  awards:['荣誉证书','award'],
  summary:['自我评价','note'],
  school:['校园经历','edu','组织名称','担任角色'],
  portfolio:['作品集','link','作品名称','类别 / 职责'],
  papers:['论文发表','note','论文题目','期刊 / 作者'],
  volunteer:['志愿服务','user','服务组织','担任角色'],
  certificates:['证书资质','award','证书名称','颁发机构'],
  languages:['语言能力','note'],
  interests:['兴趣特长','layers'],
  custom:['自定义模块','layers']
}
const styleModes={
  heading:{auto:'跟随原版',left:'左对齐',center:'居中',band:'色块页头'},
  picture:{auto:'跟随原版',left:'靠左',right:'靠右',off:'隐藏'},
  shape:{auto:'跟随原版',rect:'直角',round:'圆角',circle:'圆形'},
  sectionTitle:{auto:'跟随原版',line:'细线',bar:'竖线',shade:'底色',simple:'纯文字',number:'序号'},
  contactIcon:{auto:'显示',off:'隐藏'},
  decoration:{auto:'显示',off:'隐藏'}
}
const displayDefaults={heading:'auto',picture:'auto',shape:'auto',sectionTitle:'auto',contactIcon:'auto',decoration:'auto',nameScale:100,titleScale:100,photoScale:100}
const defaults = {...displayDefaults,template:'classic',color:palette[0],font:'sans',size:15,line:1.7,gap:22,margin:44}
const personal = {name:'姓名',role:'求职意向',phone:'手机号码',email:'电子邮箱',city:'所在城市',years:'工作经验',age:'年龄',gender:'性别',birth:'出生日期',status:'政治面貌',site:'个人主页'}
const blankItem = () => ({title:'',sub:'',from:'',to:'',text:'',link:''})
const extraOptions={
  format:['paragraph','list','number','tags','columns'],
  align:['inline','stack','timeFirst']
}
function itemLabels(section){
  return [section.mainLabel||kinds[section.kind][2]||'条目名称',section.subLabel||kinds[section.kind][3]||'补充信息']
}
const isRepeated=s=>!!kinds[s.kind][2]||!!s.repeated
const sectionFormat=s=>s.format||(s.bullets?'list':'paragraph')
const newKey=()=> 's'+crypto.randomUUID()
function makeSection(kind,id=kind){
  return {id,kind,name:kinds[kind][0],hidden:false,bullets:kind!=='summary'&&kind!=='edu',items:[blankItem()]}
}
function createDoc(example=true){
  const doc = {version:1, example,reviewed:[],title:example?'林知远的简历':'未命名简历',
    style:{...defaults}, person:{...Object.fromEntries(Object.keys(personal).map(k=>[k,''])),photo:'',more:[]},
    sections:['edu','work','project','skills','awards','summary'].map(kind=>makeSection(kind))}
  if (!example) return doc
  Object.assign(doc.person,{name:'林知远',role:'前端开发工程师',phone:'138 0013 8000',email:'linzy@example.com',city:'杭州',years:'4 年工作经验',age:'26 岁',gender:'男',photo:'portrait.svg'})
  doc.sections[0].items=[
    {title:'浙江大学',sub:'计算机科学与技术 · 本科',from:'2018.09',to:'2022.06',text:'主修课程：数据结构、计算机网络、操作系统、数据库系统、软件工程等。'}]
  doc.sections[1].items=[
    {title:'杭州云帆科技有限公司',sub:'高级前端开发工程师',from:'2024.06',to:'至今',text:'负责企业级 SaaS 平台的前端架构设计与开发，服务超过 10 万家企业用户。\n主导前端组件库建设，沉淀 50+ 个通用组件，团队开发效率提升 30%。\n通过路由懒加载、资源拆分和缓存优化，将首屏加载时间从 3.2 秒缩短至 1.5 秒。'},
    {title:'上海知行网络科技有限公司',sub:'前端开发工程师',from:'2022.07',to:'2024.05',text:'参与核心电商业务的前端开发，独立负责商品详情、购物车及订单结算模块。\n与产品、设计团队协作，优化移动端购物流程，订单转化率提升 15%。'}]
  doc.sections[2].items=[
    {title:'Flow 协同办公平台',sub:'前端负责人',from:'2024.09',to:'2025.06',text:'基于 React、TypeScript 和 WebSocket 构建多人实时协作平台，支持文档协同编辑。\n设计可拖拽的任务看板，实现任务分组、进度跟踪与成员权限管理。\n搭建前端自动化测试流程，核心业务模块测试覆盖率达到 90%。'}]
  doc.sections[3].items[0].text='熟练掌握 HTML、CSS、JavaScript 和 TypeScript，熟悉浏览器渲染机制。\n熟练使用 React、Vue 及其生态工具，有组件库设计和前端工程化实践经验。\n熟悉 Node.js、Vite、Webpack 和 Git，能独立完成项目构建与部署。'
  doc.sections[4].items[0].text='大学英语六级（CET-6） ·  校级优秀毕业生  ·  2025 年度优秀员工'
  doc.sections[5].items[0].text='热爱前端技术，关注用户体验与代码质量。善于主动沟通，能将复杂需求拆解成清晰的开发任务。'
  return doc
}

// Rebuild imported files from known fields only. No arbitrary markup, CSS or remote photo URLs.
function parseDoc(raw){
  const value=typeof raw==='string'?JSON.parse(raw):raw
  const fail=()=>{throw new Error('简历文件格式不正确')}
  const string=(x,max=100)=>typeof x==='string'&&x.length<=max?x:fail()
  const array=(arr,n)=>Array.isArray(arr)&&arr.length<=n?arr:fail()
  if(value?.version!==1) fail()
  const d=createDoc(false), s=value.style
  d.title=string(value.title)
  if(!templates.some(t=>t[0]===s.template)||!Object.hasOwn(fonts,s.font)||!/^#[a-f0-9]{6}$/i.test(string(s.color)))fail()
  for(const k of ['template','color','font'])d.style[k]=s[k]
  for(const [k,min,max] of [['size',12,20],['line',1,2.5],['gap',0,60],['margin',16,84]]){
    if(!Number.isFinite(s[k])||s[k]<min||s[k]>max)fail()
    d.style[k]=s[k]
  }
  for(const [key,options] of Object.entries(styleModes)){
    if(typeof s[key]==='string'&&Object.hasOwn(options,s[key]))d.style[key]=s[key]
  }
  for(const key of ['nameScale','titleScale','photoScale']){
    if(Number.isFinite(s[key]))d.style[key]=Math.min(140,Math.max(70,s[key]))
  }
  for(const key of Object.keys(personal))d.person[key]=string(value.person[key],160)
  const photo=string(value.person.photo,1500000)
  if(photo && photo!=='portrait.svg'&&!/^data:image\/(jpeg|png|webp);base64,[a-zA-Z0-9+/=]+$/.test(photo))fail()
  d.person.photo=photo
  d.person.more=array(value.person.more,15).map(x=>({key:string(x.key),value:string(x.value,160)}))
  const ids=new Set(['basic'])
  d.sections=array(value.sections,40).map(v=>{
    if(!Object.hasOwn(kinds,string(v.kind))||v.kind==='basic'||!/^[a-z0-9_-]+$/i.test(string(v.id))||ids.has(v.id))fail()
    ids.add(v.id)
    const items=array(v.items,40).map(item=>Object.fromEntries(Object.keys(blankItem()).map(k=>[k,string(k==='link'?item[k]??'':item[k],k==='text'?20000:k==='link'?512:160)])))
    if(!items.length)fail()
    const result={kind:v.kind,id:v.id,name:string(v.name),hidden:!!v.hidden,bullets:!!v.bullets,items,
      repeated:!!v.repeated,pageBreak:!!v.pageBreak,mainLabel:string(v.mainLabel??'',40),subLabel:string(v.subLabel??'',40)}
    for(const [key,options] of Object.entries(extraOptions))if(options.includes(v[key]))result[key]=v[key]
    return result
  })
  if(catalog.some(t=>t.key===value.sampleKey))d.sampleKey=value.sampleKey
  d.example=value.example===undefined ? (photo==='portrait.svg'||d.person.email==='linzy@example.com'||d.person.name==='林知远'||d.person.phone==='138 0013 8000'||d.sections.some(s=>s.items.some(i=>['杭州云帆科技有限公司','上海知行网络科技有限公司','Flow 协同办公平台'].includes(i.title)))) : value.example===true
  d.reviewed=Array.isArray(value.reviewed)?value.reviewed.filter(v=>typeof v==='string'&&v.length<256).slice(0,500):[]
  return d
}

// Each file and its revisions share one atomic storage entry. Identical photos are stored only once.
const shelf = (()=>{
  const prefix='qing-resume.file.', recent='qing-resume.active', legacy='qing-resume.v1'
  function load(id,includeVersions=true){
    const raw=localStorage.getItem(prefix+id)
    if(!raw)return null
    const record=JSON.parse(raw)
    const unpack=(item)=>{
      const v=item.content
      v.person.photo=record.photos[item.pic]||''
      return parseDoc(v)
    }
    return {id,stamp:record.stamp,created:record.created,updated:record.updated,content:unpack(record),
      versions:includeVersions?record.versions.map(v=>({name:v.name,manual:v.manual,time:v.time,content:unpack(v)})):[]}
  }
  function list(){
    return Object.keys(localStorage).filter(k=>k.startsWith(prefix)).map(k=>{
      try{
        const r=JSON.parse(localStorage.getItem(k))
        return {id:k.slice(prefix.length),title:r.content.title,role:r.content.person.role,created:r.created,updated:r.updated}
      }catch{return null}
    }).filter(Boolean).sort((a,b)=>b.updated-a.updated)
  }
  function count(){
    return Object.keys(localStorage).filter(k=>k.startsWith(prefix)).length
  }
  function select(id){localStorage.setItem(recent,id)}
  function initial(){
    const current=localStorage.getItem(recent)
    const id=current||list()[0]?.id
    if(id){
      const found=load(id)||load(list()[0]?.id)
      if(found)return found
    }
    if(current!==null)return null
    const old=localStorage.getItem(legacy)
    if(!old)return null
    const migrated=create(parseDoc(old))
    select(migrated.id)
    return migrated
  }
  function write(file){
    const prev=localStorage.getItem(prefix+file.id)
    if(file.stamp && (!prev||JSON.parse(prev).stamp!==file.stamp))throw Error('conflict')
    const photos=[]
    const pack=({content,...rest})=>{
      const {photo,...person}=content.person
      let pic=photos.indexOf(photo)
      if(pic===-1)pic=photos.push(photo)-1
      return {...rest,pic,content:{...content,person}}
    }
    const stamp=crypto.randomUUID()
    const updated=Date.now()
    const packed={stamp,created:file.created,updated,...pack({content:file.content}),versions:file.versions.map(pack),photos}
    localStorage.setItem(prefix+file.id,JSON.stringify(packed))
    Object.assign(file,{stamp,updated})
  }
  function create(content){
    const file={id:crypto.randomUUID(),created:Date.now(),content,versions:[]}
    write(file)
    return file
  }
  function record(file,content,name,manual=false){
    const old=file.versions
    if(!manual&&old[0]&&JSON.stringify(old[0].content)===JSON.stringify(content))return
    const entry={content:structuredClone(content),time:Date.now(),name,manual}
    let count=0
    file.versions=[entry,...old].filter(v=>v.manual||++count<=12)
  }
  function remove(id){localStorage.removeItem(prefix+id)}
  return {load,list,count,initial,write,create,select,record,remove}
})()

const exampleData=createDoc()
const sampleFields={...personal,photo:'照片',from:'开始时间',to:'结束时间',text:'详细内容'}
function sampleIssues(data,includeConfirmed=false){
  if(!data.example)return []
  const referenceDoc=data.sampleKey?roleExample(data.sampleKey):exampleData
  const issues=[]
  function add(id,key,label,value,index,section){
    const token=JSON.stringify([id,index,key,value])
    if(!includeConfirmed&&data.reviewed.includes(token))return
    issues.push({id,key,label,value,index,section,token})
  }
  for(const key of [...Object.keys(personal),'photo']){
    const value=referenceDoc.person[key]
    if(value&&data.person[key].trim()===value)add('basic',key,sampleFields[key],value,null,'基本信息')
  }
  for(const section of data.sections){
    const reference=referenceDoc.sections.find(s=>s.kind===section.kind)
    if(section.hidden||!reference)continue
    const labels={...sampleFields,title:kinds[section.kind][2]||'标题',sub:kinds[section.kind][3]||'副标题'}
    section.items.forEach((item,i)=>{
      const name=(section.name||reference.name)+(section.items.length>1?' · 第 '+(i+1)+' 条':'')
      for(const [key,raw] of Object.entries(item)){
        const value=raw.trim().replace(/\*\*|__|~~/g,'')
        if(!value)continue
        if(key==='text'){
          const phrases=reference.items.flatMap(v=>v.text.split('\n')).filter(Boolean)
          for(const phrase of phrases){
            if(value.includes(phrase))add(section.id,key,labels[key],phrase,i,name)
          }
        }else if(reference.items.some(v=>v[key]===value)){
          add(section.id,key,labels[key],value,i,name)
        }
      }
    })
  }
  return issues
}

// Each entry defines a layout and a separate editable career example.
templates.push(
  ['folio','青蓝书签','#1165bd'],['iris','紫藤序章','#7055ba'],['line','墨色双线','#25354a'],
  ['sprout','青竹侧栏','#047667'],['ruby','朱砂标记','#bf3d45'],['glacier','冰川蓝调','#087da6'],
  ['track','时间坐标','#2463ac'],['slate','石墨方格','#303e50'],['sunset','暮色暖橙','#b44b25'],
  ['ink','墨韵留白','#2d4752'],['mint','薄荷圆点','#13846a'],['indigo','靛蓝序号','#3e51b3'],
  ['ribbon','晴空飘带','#197bb6'],['rose','琥珀玫瑰','#ac4066'],['grid','模块分栏','#206c72'],
  ['sand','金棕简报','#906125'],['steel','深海蓝图','#25446e'],['willow','柳色素笺','#4b783b']
)
// Layout, career, stage, filters, focus, degree, skills, experience, project, second project.
const catalog=[
 ['folio','Java 后端开发','校招','Java 后端开发 大学生','用课程设计和实习展示接口优化成果。','软件工程','Java、Spring Boot、MySQL、Redis','订单中心','为订单状态变更补齐异常分支，编写 42 条集成用例。','排查列表页重复查询，将单次请求的查询次数从 18 次降到 3 次。','校园二手书市集','设计图书、订单和库存三张核心表，用版本号解决同时下单的问题。','对比活动前后的慢查询记录，调整联合索引，让搜索耗时下降 41%。','实验室预约系统','把预约拆成半小时时段，增加冲突提示和候补通知。'],
 ['formal','高级后端开发','社招','Java 后端开发 架构','用服务规模和稳定性数据说明架构决策。','计算机科学与技术','Java、Spring Cloud、Kafka、MySQL','交易基础平台','带领 5 人小组拆分交易服务，逐步迁移 12 条业务链路。','统一链路追踪口径，将线上异常的平均定位时间从 40 分钟降到 12 分钟。','跨区域结算平台','按商户拆分结算任务，用幂等流水避免重试造成重复记账。','将批处理改为增量核对，日终对账耗时从 3 小时降至 46 分钟。','库存服务重构','分阶段迁移 6 个仓库的库存数据，为每一阶段准备核对报表。'],
 ['iris','AI 应用开发','社招','AI应用开发 Python 大模型','完整展示知识库检索、模型评估和应用交付。','人工智能','Python、FastAPI、RAG、向量检索','智能客服平台','对 8 个产品线的文档进行结构化切分，为回答增加可追溯的来源。','整理高频问题评测集，通过混合检索和重排将前五条命中率提高到 89%。','企业知识助手','根据用户问题选择产品文档或历史工单，支持多轮追问和来源回看。','建立 320 条人工复核样本，按问题类型比较答案准确度和耗时。','会议纪要助手','为会议转写结果补充行动项、负责人和原文时间戳，支持人工校正。'],
 ['sprout','前端开发','实习','前端开发 大学生 校招','突出组件设计、页面还原和浏览器性能。','计算机科学与技术','Vue 3、TypeScript、CSS、Vite','校园服务前端','参与选课系统移动端改版，完成课程卡片与冲突提醒组件。','在 8 种屏幕尺寸下验证课表交互，修复长课程名导致的换行问题。','社团活动日历','以组合式函数复用日期选择和筛选逻辑，为活动列表增加虚拟滚动。','拆分首屏资源并延迟加载图片，将移动端首屏时间缩短 0.8 秒。','个人作品集','为 12 个作品制作可按标签筛选的展示页，支持键盘浏览和深色模式。'],
 ['classic','前端开发','社招','前端开发 React','从业务结果切入，展开组件复用和性能优化。','软件工程','React、TypeScript、Next.js、WebSocket','协同办公产品','负责文档编辑器和实时评论模块，支持多人同时查看修订记录。','统一表单组件和数据校验规则，覆盖 36 个业务页面。','Flow 协作看板','设计多列拖拽和键盘排序，允许用户离线编辑后同步任务状态。','在列表视图引入分段渲染，将千条任务的首屏耗时降到 1.2 秒。','应用体验监测','按浏览器版本拆分页面加载数据，帮助团队复现并解决 9 个卡顿问题。'],
 ['line','大模型算法','校招','大模型算法 Python 大学生','用实验设计、基线和评估结果呈现研究经验。','计算机科学与技术','Python、PyTorch、Transformers、LoRA','文本理解课题组','复现三个公开文本分类基线，统一清洗规则与验证集划分。','记录不同随机种子的结果，分析长文本样本的误判来源。','长文档摘要评测','按文档长度和领域构建评测集，对比不同分段策略的信息遗漏率。','用双人标注校准自动评分，记录摘要覆盖率与推理耗时的变化。','多语种问答实验','比较四组微调参数，在相近显存占用下将验证集 F1 提高 3.1 个点。'],
 ['ruby','产品经理','社招','产品经理 B端','围绕用户访谈、需求取舍和上线指标组织内容。','信息管理与信息系统','用户访谈、原型设计、SQL、A/B 测试','商家增长产品','访谈 26 家新入驻商户，找出首次发布商品时的三个主要障碍。','分两期上线商品导入和价格预检，首次发布完成率提高 11 个百分点。','商家工作台改版','按店铺规模拆分用户路径，将高频操作集中到首页快捷入口。','与数据团队设计对照实验，核实单次上架耗时从 7 分钟缩短至 4 分钟。','会员权益中心','定义成长值和到期提醒规则，组织客服、运营和研发共同验收。'],
 ['glacier','软件测试开发','实习','测试开发 Python 大学生 校招','展现测试用例、自动化回归与缺陷跟踪能力。','软件工程','Python、pytest、Playwright、SQL','质量保障小组','按业务优先级维护购物流程回归用例，跟踪 23 个缺陷的修复结果。','把重复的测试数据准备工作写成脚本，单轮回归节省 25 分钟。','在线商城回归测试','围绕下单、退款和优惠券叠加设计 64 条场景，自动生成测试报告。','将失败用例与页面截图、操作步骤关联，便于研发复现问题。','移动端兼容性记录','建立常见机型与系统版本矩阵，定位 6 处小屏设备的布局异常。'],
 ['track','Go 后端开发','社招','Go 后端开发 云原生','用时间线串起并发处理、延时和容量治理。','计算机科学与技术','Go、gRPC、PostgreSQL、Kubernetes','消息基础设施','负责通知服务的任务分发、限流和失败重试，支撑日均 600 万条消息。','按租户划分独立队列，降低大客户批量发送对短消息延时的影响。','异步任务调度器','设计按优先级调度的工作池，动态调整各类任务的并发上限。','在相同负载下对比多个批次大小，将队列平均等待时间缩短 38%。','服务可观测性平台','整合请求耗时、队列深度和失败原因，补齐值班排查手册。'],
 ['slate','嵌入式开发','校招','嵌入式 C++ 大学生','把硬件平台、驱动调试与实测数据写在一起。','电子信息工程','C、C++、STM32、FreeRTOS','传感器应用团队','负责环境传感器的驱动适配与精度校准，整理 4 种板卡的测试记录。','用逻辑分析仪定位采样间隔抖动，调整通信时序并验证稳定性。','低功耗温湿度记录仪','实现周期采样、数据缓存和断点续传，完成 72 小时连续运行验证。','调整休眠周期和外设唤醒顺序，将待机电流从 82 微安降至 31 微安。','桌面电子时钟','编写屏幕刷新和按键消抖逻辑，支持闹钟设置与断电恢复。'],
 ['sunset','内容运营','校招','运营 大学生 新媒体','把选题策划、内容制作与增长数据连起来。','网络与新媒体','选题策划、内容排期、剪映、Excel','品牌内容组','维护校园生活栏目，每周从评论反馈中提炼选题并完成两篇推文。','比较不同发布时间与封面的表现，连续六周跟踪读者留存。','毕业季人物专访','采访 12 位毕业生，整理选题大纲、授权记录和图文素材。','将长访谈拆成短视频和图文两种形式，系列内容累计阅读 8.6 万次。','城市漫步专题','邀请本地社团共创 6 条路线，收集参与者反馈并发布修订版地图。'],
 ['ink','数据分析','实习','数据分析 Python 大学生 校招','把分析问题、方法和业务建议放在同一页。','统计学','SQL、Python、pandas、Tableau','经营分析团队','整理订单与活动明细，统一退款、取消和跨月交易的统计口径。','搭建周度复购看板，将手工更新报表的时间从半天缩短到 20 分钟。','用户留存分群分析','按首单来源和客单价拆分用户，比较新客前三个月的复购变化。','定位流失集中的第二周，提出分组触达方案并跟踪试验结果。','城市骑行需求预测','合并气象和节假日数据，用时间切分验证高峰时段的预测误差。'],
 ['mint','AI 产品经理','校招','产品经理 AI应用开发 大学生','用具体评估指标描述 AI 产品原型与用户反馈。','信息管理与信息系统','Figma、需求分析、用户研究、模型评测','智能办公产品组','整理 70 份试用反馈，按内容错误和操作成本区分改进优先级。','与设计师完成引用来源和纠错反馈的交互原型，组织两轮可用性测试。','论文阅读助手','将文献对比拆成研究方法、数据和结论三个字段，提供原文定位。','设计 50 份对照任务，验证用户查找证据的平均用时下降 27%。','校园问答小程序','梳理新生常见问题，设计回答过期提示与校园服务人工转接流程。'],
 ['indigo','全栈开发','社招','Java 前端开发 后端开发','展示独立负责的功能边界、交付质量与维护成本。','软件工程','Java、Spring Boot、Vue 3、PostgreSQL','企业服务研发组','从访谈到上线独立交付预约、合同和对账模块，覆盖 16 家门店。','将跨端重复的金额校验统一到服务端，减少月末对账差异。','门店预约平台','设计资源日历、时段锁定和取消候补，提供管理端批量调整入口。','用模拟订单验证高峰预约流程，避免重复时段被二次分配。','合同文档工作台','实现模板字段映射、文档预览和归档查询，支持 7 种合同类型。'],
 ['ribbon','C++ 开发','社招','C++ 客户端','突出工程优化、跨平台适配与性能测量。','计算机科学与技术','C++17、Qt、CMake、OpenGL','桌面端研发组','维护多平台图像浏览器，负责文件列表、预览缓存和快捷键管理。','针对长时间编辑引起的内存增长增加回收策略，峰值占用下降 29%。','大图分块预览引擎','根据缩放比例选择图块，优先渲染可见区域并取消过期任务。','建立 6 组标准素材对比滚动帧率，减少高分辨率显示器下的闪烁。','跨平台构建改造','统一 Windows 和 macOS 的依赖清单与构建配置，减少版本差异。'],
 ['jade','测试开发','社招','测试开发 Java Python','量化持续集成、回归效率和质量改进。','软件工程','Python、Java、JUnit、Jenkins','支付质量平台','梳理退款和对账的核心场景，建立发布前回归清单和故障复盘机制。','改造测试环境的数据初始化流程，回归任务平均时长降低 35%。','自动化测试平台','按业务模块拆分任务，复用测试环境并为长耗时场景独立排队。','对 1800 条用例做稳定性分析，将偶发失败率从 4.1% 降至 0.9%。','发布质量看板','整合缺陷趋势、回归范围和版本变更，向团队提供发布风险摘要。'],
 ['rose','交互设计','实习','设计 UI/UX 大学生 校招','用作品案例讲清用户研究和界面迭代过程。','数字媒体艺术','Figma、原型制作、可用性测试、设计规范','体验设计组','负责会员中心移动端原型和设计标注，跟进客户端实现与走查。','整理 22 个高频界面元素，制作带状态和尺寸说明的共享组件。','校园地图无障碍改版','跟随 8 名新生完成寻路任务，记录入口难找和楼层切换等问题。','增加地标提示和大字号模式，二轮测试的独立完成率提高到 90%。','阅读器交互原型','设计单手翻页和笔记定位流程，整理 4 套不同场景的字号预设。'],
 ['grid','数据工程','社招','数据分析 Python 后端开发','按数据链路梳理指标、调度与质量保障。','数据科学与大数据技术','Python、SQL、Spark、Airflow','数据基础平台','维护营销分析主题表和日常调度任务，制定字段变更的影响检查清单。','整合重复的数据加工步骤，核心报表产出时间提前 50 分钟。','经营指标统一平台','与财务、运营核对 46 项指标，记录统计周期、过滤条件和数据来源。','为核心表添加完整性检查和延迟提醒，按责任人推送异常摘要。','用户行为数据仓库','统一网页与移动端的事件命名，补齐会话标识和版本信息。'],
 ['sand','商业分析','校招','数据分析 运营 大学生','把市场研究和商业判断写成可验证的建议。','经济学','Excel、SQL、市场研究、财务建模','商业分析团队','整合 12 个城市的门店表现，拆分选址、人流与品类对收入的影响。','梳理异常折扣记录，为季度复盘补齐不同渠道的利润率对照。','社区零售选址分析','基于公开客流、租金和竞品数据建立选址评分表，提出三组候选商圈。','通过调整租金与客单价假设，标注各方案达到盈亏平衡的条件。','品牌定价调研','完成 218 份有效问卷的清洗与分群，输出三档套餐的接受度分析。'],
 ['steel','云平台开发','社招','Go 后端开发 云原生','强调容量规划、资源调度与交付可靠性。','网络工程','Go、Kubernetes、Prometheus、Docker','云资源管理团队','负责集群资源配额和成本报表，为 30 个研发小组提供容量趋势。','统一发布任务的记录方式，允许开发者逐步检查异常阶段和回退结果。','弹性资源调度服务','依据近七天的使用峰值推荐资源配额，对批处理任务设置错峰窗口。','在两个集群试运行四周，闲置计算资源占比降低 16 个百分点。','日志检索体验改版','按应用和部署批次组织日志视图，增加常用查询的保存与共享。'],
 ['willow','校园通用','实习','大学生 校招 运营','用课程实践和社团成果写出第一份简历。','工商管理','活动策划、问卷设计、Excel、文案写作','学生服务中心','参与新生报到指引和咨询台排班，汇总 50 余条常见问题。','梳理报名和签到表格，协助老师核对参与者名单与物资数量。','校园图书交换周','组织 16 名志愿者完成图书登记、分类和现场换书，累计流转 860 册。','根据首日排队记录增设预约时段，将平均等候时间缩短至 6 分钟。','大学生消费调研','负责问卷设计、数据清洗和课堂汇报，按年级比较消费结构差异。'],
 ['pure','Python 开发','校招','Python 后端开发 大学生','突出接口开发、任务处理与实践能力。','计算机科学与技术','Python、FastAPI、PostgreSQL、Celery','应用开发组','实现数据报表导出和进度查询，为耗时任务补充状态提示。','编写自动化数据校验脚本，减少月报核对中的手工操作。','校园资料索引站','解析课程资料标题与章节，允许按学期、课程和关键词检索。','将文件处理拆成异步任务，支持失败后的断点恢复和进度展示。','课程反馈统计工具','将多份调查表合并并清理重复记录，生成按课程分类的反馈摘要。'],
 ['plain','大模型应用开发','实习','AI应用开发 大模型算法 Python 大学生','从原型、数据处理到用户试用完整呈现项目。','人工智能','Python、向量检索、FastAPI、模型评估','应用创新组','整理技术手册的标题层级和表格内容，帮助同事快速定位参考章节。','维护问答样本和每周评测记录，将异常回答按原因分类并跟进。','课程资料问答助手','按章节切分讲义，组合关键词和语义召回，回答附带页码与出处。','对比 4 种段落长度，用 120 道课程问题检查引用准确率和推理时间。','读书笔记整理器','为摘录自动生成主题草稿，保留人工合并和修改标签的入口。'],
 ['banner','用户运营','社招','运营 增长','从用户分层、活动设计到复盘呈现运营成果。','市场营销','用户分层、社群运营、SQL、活动策划','会员运营团队','按访问频次划分会员群体，设计新客引导和回访任务。','联动客服调整新手答疑时段，首周活跃率提高 9 个百分点。','会员成长计划','围绕首次使用、连续参与和老客分享设置任务，按周复盘各阶段流失。','用两组用户对比奖励方案，在预算持平的情况下提升月度复访率 14%。','城市体验官计划','建立招募、培训和反馈流程，与 24 位体验官共创活动指南。']
].map(([key,role,stage,tags,description,degree,skills,team,task,result,project,method,outcome,extra,detail],i)=>{
  const [,layout,color]=templates.find(t=>t[0]===key)
  return {key,role,stage,tags:tags.split(' '),description,degree,skills,team,task,result,project,method,outcome,extra,detail,layout,color,i}
})

const roleSkills={
  folio:'能用执行计划判断索引是否生效，熟悉事务隔离和缓存一致性问题。|用单元测试覆盖订单状态转换，使用压测数据比较接口优化效果。',
  formal:'能按业务量估算峰值吞吐量，设计限流、降级与故障恢复方案。|熟悉消息重试和分布式事务，能为跨服务流程设计幂等与对账机制。',
  iris:'能够独立搭建从文档解析、向量检索到引用展示的问答流程。|按检索命中率、回答正确率和单次调用成本对比不同模型方案。',
  sprout:'能用组合式函数组织复用逻辑，独立实现响应式布局与表单交互。|熟悉浏览器性能面板，能定位资源加载、重复渲染与布局抖动问题。',
  classic:'能维护多端共用的组件库，处理异步请求、缓存更新与离线同步。|能用浏览器性能记录定位长任务，结合真实访问数据评估优化效果。',
  line:'能完成训练数据预处理、模型微调与消融实验，记录可复现的参数配置。|熟悉文本分类与生成任务的评测方法，能区分训练误差与标注噪声。',
  ruby:'能独立撰写产品需求文档，用流程图描述审批、退款等异常分支。|能从访谈和行为数据中确定优先级，为上线功能设计可验证的目标。',
  glacier:'能针对边界值和异常输入设计用例，独立编写接口和页面回归脚本。|熟悉缺陷记录与复测流程，能用日志和数据库记录核实业务结果。',
  track:'熟悉协程调度、通道与上下文管理，能够排查阻塞及资源泄漏。|能通过链路追踪和负载测试分析尾延时，制定服务容量扩展计划。',
  slate:'熟悉中断、定时器、串口和 I²C 通信，能独立查阅芯片手册完成驱动适配。|能用示波器和逻辑分析仪核对信号时序，记录实测功耗与误差范围。',
  sunset:'能从读者留言归纳主题，完成采访提纲、图文编辑与短视频脚本。|熟悉曝光、完读和分享指标，用分组数据判断选题与封面的效果。',
  ink:'能使用窗口函数完成用户分群、留存分析和多表核对。|熟悉常用假设检验与回归分析，能说明样本选择对结论的影响。',
  mint:'能把用户任务拆成可测试步骤，针对不同回答类型编写评估标准。|能比较模型质量、响应速度和使用成本，定义功能异常时的引导方式。',
  indigo:'能从业务流程设计数据结构和接口契约，独立交付前端与服务端功能。|熟悉数据库迁移、自动化构建和应用监控，能制定版本回退方案。',
  ribbon:'熟悉对象生命周期和跨线程任务调度，能用性能工具定位内存增长。|能编写跨平台构建配置，维护高分辨率屏幕下的绘制和交互逻辑。',
  jade:'掌握接口、组件与端到端测试的分工，能为持续集成设计分层回归策略。|能从历史失败数据识别不稳定用例，定位环境、数据与产品问题。',
  rose:'能根据用户访谈绘制任务流程，完成低保真原型和高保真交付稿。|熟悉组件状态与无障碍规范，能独立主持可用性测试并归纳改进建议。',
  grid:'熟悉维度建模与增量加工，能用执行计划分析任务倾斜和资源消耗。|能制定数据质量规则和指标口径，设计任务重跑与历史补数流程。',
  sand:'熟悉市场规模估算、盈亏平衡分析与用户调研，能核对数据来源。|能用敏感性分析比较经营方案，将假设、证据和结论整理为简报。',
  steel:'熟悉容器编排、资源调度和滚动发布，能根据服务负载评估集群容量。|能设计应用指标和告警规则，结合日志与运行记录复盘服务故障。',
  willow:'能独立完成活动预算、报名统计和现场分工，协调场地与物资安排。|熟悉数据透视表和常用查找函数，能够整理访谈记录和汇报材料。',
  pure:'熟悉异步任务、关系型数据库和接口设计，能为长任务设计进度查询。|能编写自动化脚本清洗表格数据，用测试用例验证空值和异常格式。',
  plain:'能够按文档层级拆分长文本，搭建带原文引用的检索问答原型。|能构建小规模评测集，比较不同检索配置的相关性、延时和成本。',
  banner:'能结合用户行为和生命周期设计分层触达计划，验证活动增量。|熟悉渠道归因和用户留存分析，能从群聊与问卷整理用户需求。'
}
function roleExample(key){
  const t=catalog.find(v=>v.key===key)
  const data=createDoc(false)
  const experienced=t.stage==='社招',intern=t.stage==='实习'
  const name = '陈以安 林书言 许知遥 周沐 江澄 张若川 苏禾 陆言 沈行 陈昕 周晴 何子轩 夏予宁 林一鸣 许文哲 顾嘉言 白雨桐 邵青 叶明 赵嘉树 程可 宋远 乔安 李亦凡'.split(' ')[t.i]
  const school=['浙江大学','南京大学','武汉大学','北京邮电大学','上海大学','电子科技大学'][t.i%6]
  const company=['云帆科技','知行网络','远川信息','栖木科技','青禾数字','星图科技'][t.i%6]
  const dates=experienced?['2017.09','2021.06']:intern?['2024.09','2028.06']:['2023.09','2027.06']
  data.sampleKey=key
  data.example=true
  data.title=name+'的简历'
  data.style={...defaults,template:key,color:t.color,gap:23,line:1.7,margin:42}
  const position=({'校园通用':'活动策划','交互设计':'交互设计师','数据分析':'数据分析师','商业分析':'商业分析师','数据工程':'数据工程师'})[t.role]||t.role+(/经理|运营/.test(t.role)?'':'工程师')
  Object.assign(data.person,{name,role:position+(intern?'（实习）':''),phone:'138 0000 '+(1000+t.i),email:'resume'+(t.i+1)+'@example.com',
    city:['杭州','上海','北京','深圳','广州','成都'][t.i%6],years:experienced?'5 年工作经验':intern?'每周可实习 4 天':'2027 届毕业生',photo:['line','ink','grid','indigo','pure','sand','slate'].includes(key)?'':'portrait.svg'})
  function section(kind,items){
    const s=makeSection(kind)
    s.items=items.map(([title,sub,from,to,...lines])=>({title,sub,from,to,text:lines.join('\n')}))
    return s
  }
  const edu=section('edu',[[school,t.degree+' · 本科',...dates,experienced?'':'专业成绩位列年级前 12%，获校级学业奖学金。']])
  const skills=section('skills',[['','','','','常用工具与方法：'+t.skills+'。',...roleSkills[key].split('|')]])
  const work = section(experienced?'work':'intern',[[company+' · '+t.team,experienced?position:'实习生',experienced?'2023.07':'2026.06',experienced?'至今':'2026.09',t.task,t.result]])
  const project=section('project',[[t.project,experienced?'项目负责人':'核心成员',experienced?'2025.04':'2025.09','2026.03',t.method,t.outcome],[t.extra,experienced?'项目成员':'小组负责人',experienced?'2024.02':'2025.03',experienced?'2024.11':'2025.07',t.detail]])
  if(experienced)work.items.push({title:'星禾信息技术有限公司',sub:position,from:'2021.07',to:'2023.06',
    text:'负责「'+t.extra+'」的需求梳理与交付，协调跨团队评审并跟踪上线反馈。\n'+t.detail})
  if(experienced)project.items.pop()
  const awards=section('awards',[['','','','',experienced?'年度优秀项目奖（2025） · 大学英语六级（CET-6）':'校级优秀学生（2025） · 大学英语六级（CET-6）']])
  data.sections = experienced?[work,project,skills,edu,awards]:intern?[edu,project,work,skills,awards]:[edu,skills,work,project,awards]
  return data
}
