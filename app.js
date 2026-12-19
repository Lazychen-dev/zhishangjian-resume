const panel=$('#panel'), dialog=$('#dialog'), viewport=$('#viewport'), sheets=$('#sheets')
const stack=[], future=[]
let doc=createDoc(), active='basic', mode='edit', scale=1, zoom='width'
let lastInput=null, saved=true, toastTimer, dragId, priorZoom
let file=null, starting=true, conflict=false, temporary=false
try{
  file=shelf.initial()
  if(file){doc=file.content;starting=false}
}catch{saved=false;temporary=true}

function toast(message){
  clearTimeout(toastTimer)
  $('#toast').hidden=false
  $('#toast').textContent=message
  toastTimer=setTimeout(()=>$('#toast').hidden=true,3000)
}
function updateBar(){
  $('#doc b').textContent=doc.title
  $('#saveStatus').innerHTML=starting?'':saved?'<span class="status-dot"></span><span>已保存</span>':'<span class="status-dot"></span><span>'+(conflict?'另一窗口已修改，点此另存':'保存失败，请备份')+'</span>'
  $('#starter').hidden=!starting||isPreview()
  $('.guide').hidden=starting
  $('.shelf span').textContent=temporary?'':String(shelf.count())
  document.body.classList.toggle('starting',starting)
  document.body.classList.toggle('save-error',!saved)
  markExamples()
  $('#saveStatus').title='简历仅保存在当前浏览器'
  $('[data-act="undo"]').disabled=!stack.length
  $('[data-act="redo"]').disabled=!future.length
}
function save(){
  if(starting){starting=false}
  try{
    if(!file){
      file=shelf.create(doc)
      if(stack.length){shelf.record(file,stack.at(-1),'初始版本');shelf.write(file)}
      shelf.select(file.id)
    }else{
      file.content=doc
      shelf.write(file)
    }
    saved=true
    temporary=false
    conflict=false
  }catch(error){
    saved=false
    conflict=error.message==='conflict'
    if(!conflict)temporary=true
  }
  updateBar()
}
function snapshot(input=null){
  if(!input||input!==lastInput){
    if(file)shelf.record(file,doc,'自动保存')
    stack.push(structuredClone(doc))
    if(stack.length>50)stack.shift()
  }
  lastInput=input
  future.length=0
}
function historyStep(from,to){
  if(!from.length)return
  if(file)shelf.record(file,doc,'撤销或重做前')
  to.push(doc)
  doc=from.pop()
  lastInput=null
  if(!currentSection())active='basic'
  refresh()
}
function modify(change,resetPanel=true){
  snapshot()
  change()
  refresh(resetPanel)
}
const currentSection=()=>doc.sections.find(v=>v.id===active)
const button=(act,symbol,title,attrs='')=>`<button class="ico" title="${title}" aria-label="${title}" data-act="${act}" ${attrs}>${icon(symbol,17)}</button>`
function markActivePiece(){
  $$('.piece.active-piece',sheets).forEach(el=>el.classList.remove('active-piece'))
  if(isPreview())return
  const target=$('.piece.block-title[data-id="'+active+'"]',sheets)||$('.piece.identity[data-id="'+active+'"]',sheets)
  if(target)target.classList.add('active-piece')
}
function drawSide(){
  $('#modules').innerHTML=[{id:'basic',name:'基本信息',kind:'basic'},...doc.sections].map(s=>{
    const filled=s.id==='basic'?0:isRepeated(s)?s.items.filter(it=>Object.values(it).some(v=>v?.trim())).length:0
    const meta=s.id==='basic'||s.hidden||!filled?'':`<em class="mod-meta">${filled}</em>`
    return `<div class="module ${s.id===active?'active':''} ${s.hidden?'muted':''}" data-module="${s.id}" ${s.id!=='basic'?'draggable="true"':''}>
    <button data-act="select" data-id="${s.id}">${icon(kinds[s.kind][1],16)}<span>${esc(s.name||kinds[s.kind][0])}</span>${meta}</button>
    ${s.id==='basic'?'':'<span class="mod-tools">'+button('toggle',s.hidden?'hide':'eye',s.hidden?'显示模块':'隐藏模块',`data-id="${s.id}"`)+'<span class="grip" title="拖动排序">'+icon('grip',14)+'</span></span>'}
    </div>`
  }).join('')
  markActivePiece()
}
function resizeSheet(){
  const width=viewport.clientWidth, height=viewport.clientHeight
  if(!width)return
  const inset=width<=510?22:width<=760?44:64
  const fitWidth=(width-inset)/794
  scale=zoom==='width'?Math.min(1,fitWidth):zoom==='page'?Math.min(fitWidth,(height-22)/1123):zoom
  scale=Math.max(.15,scale)
  sheets.style.setProperty('--scale',scale)
  sheets.style.width=794*scale+'px'
  for(const w of $$('.page-wrap',sheets)){
    w.style.width=794*scale+'px'
    w.style.height=1123*scale+'px'
  }
  $('#percent').textContent=Math.round(scale*100)+'%'
  $('[data-act="minus"]').disabled=scale<=.25
  $('[data-act="plus"]').disabled=scale>=1.8
  updateCount()
}
function updateCount(){
  const total=sheets.childElementCount
  const page=1+Math.min(total-1,Math.floor((viewport.scrollTop+viewport.clientHeight*.4)/(1123*scale+24)))
  $('.tools').classList.toggle('multipage',total>1)
  $('.pageCount').textContent=total>1?`第 ${page} / ${total} 页`:''
}
function drawPaper(){
  renderSheets(doc)
  resizeSheet()
  if(!$('.piece',sheets)&&!isPreview()){
    $('.sheet-inner',sheets).innerHTML=blankCanvas()
  }
  markActivePiece()
}
function refresh(resetPanel=true){
  drawSide()
  drawPaper()
  if(resetPanel) drawPanel()
  save()
}
function setZoom(next){
  const pos=viewport.scrollTop/scale
  zoom=next
  resizeSheet()
  viewport.scrollTop=Math.round(pos*scale)
  viewport.scrollLeft=Math.max(0,(viewport.scrollWidth-viewport.clientWidth)/2)
}
function reveal(id,index){
  const el=$('.piece[data-id="'+id+'"]'+(index==null?'':'[data-index="'+index+'"]'),sheets)
  if(!el)return
  const delta=el.getBoundingClientRect().top-viewport.getBoundingClientRect().top
  if(delta<0||delta>viewport.clientHeight*.55) viewport.scrollBy({top:delta-40,behavior:'smooth'})
}
function thumbnail([key,label]){
  const selected=doc.style.template===key
  return `<button class="choice ${selected?'chosen':''}" data-act="template" data-key="${key}" aria-pressed="${selected}">
    <div class="mini-frame"><div class="mini" inert aria-hidden="true"></div>${selected?'<span>'+icon('check',12)+'</span>':''}</div>${label}</button>`
}
function scaleUnit(key){return key==='line'?'':key.endsWith('Scale')?'%':' px'}
function selectRow(key,label,values=styleModes[key],value=doc.style[key],type='style'){
  return `<label class="setting"><span>${label}</span><select data-${type}="${key}">${Object.entries(values).map(([k,text])=>`<option value="${k}" ${value===k?'selected':''}>${text}</option>`).join('')}</select>${icon('down',16)}</label>`
}
function segRow(key,label,values=styleModes[key],value=doc.style[key],type='style',grid3=false){
  const entries=Object.entries(values)
  const short=text=>text==='跟随原版'?'默认':text==='色块页头'?'色块':text
  return `<div class="seg-block"><span class="seg-label">${label}</span><div class="seg-group ${grid3?'grid-3':''}" style="--cols:${entries.length}" role="group" aria-label="${label}">
    ${entries.map(([k,text])=>`<button data-act="setSeg" data-seg-type="${type}" data-seg-key="${key}" data-seg-val="${k}" aria-pressed="${value===k}" title="${text}">${short(text)}</button>`).join('')}
  </div></div>`
}
function slider(key,label,min,max,step){
  const v=doc.style[key]
  return `<label class="setting"><span>${label}</span><input type="range" data-style="${key}" value="${v}" min="${min}" max="${max}" step="${step}" style="--p:${(v-min)/(max-min)*100}%"><output>${v}${scaleUnit(key)}</output></label>`
}
function settings(){
  const s=doc.style
  const selection=templates.find(t=>t[0]===s.template)
  const top=templates.slice(0,3)
  if(!top.includes(selection))top[2]=selection
  const fontSamples={sans:'黑体 Aa',modern:'现代 Aa',song:'宋体 雅',kai:'楷体 韵'}
  return `<section><div class="between"><h3>简历模板</h3>
    <button class="link" data-act="templates">全部 ${templates.length} 套 ${icon('right',14)}</button></div>
    <div class="choices">${top.map(thumbnail).join('')}</div></section>
    <section><div class="between"><h3>主题颜色</h3><span class="color-hex">${esc(s.color)}</span></div>
    <div class="colors">${palette.map((color,i)=>`<button class="color" data-act="color" data-color="${color}" style="--c:${color}" aria-label="${['蓝色','深灰','青色','绿色','紫色','橙色','红色'][i]}" aria-pressed="${s.color===color}">${s.color===color?icon('check',15):''}</button>`).join('')}
    <label class="custom color" title="自定义主题色" ${palette.includes(s.color)?'':'style="background:'+s.color+'"'}>${icon(palette.includes(s.color)?'plus':'check',13)}<input type="color" aria-label="自定义主题色" value="${s.color}" data-style="color"></label>
    </div></section>
    <section><h3>文字与排版</h3>
    <div class="font-grid" role="group" aria-label="字体选择">${Object.entries(fonts).map(([key,[label,family]])=>
      `<button class="font-card" data-act="setSeg" data-seg-type="style" data-seg-key="font" data-seg-val="${key}" aria-pressed="${key===s.font}" style="font-family:${esc(family)}"><strong>${fontSamples[key]||label}</strong><span>${label}</span></button>`).join('')}</div>
    ${slider('size','字号',12,20,.5)}
    ${slider('line','行间距',1,2.5,.1)}
    ${slider('gap','模块间距',0,60,1)}
    ${slider('margin','页边距',16,84,1)}</section>
    <section class="tweak"><h3>页头与照片</h3>
      ${segRow('heading','页头布局')}${segRow('picture','照片位置')}${segRow('shape','照片形状')}
      ${slider('photoScale','照片大小',70,140,5)}${slider('nameScale','姓名大小',70,140,5)}
      ${segRow('contactIcon','联系图标')}
    </section>
    <section class="tweak"><h3>模块标题</h3>
      ${segRow('sectionTitle','标题样式',styleModes.sectionTitle,s.sectionTitle,'style',true)}
      ${slider('titleScale','标题大小',70,140,5)}
      ${segRow('decoration','标题图标')}
    </section>
    <div class="keep-layout"><button class="link" data-act="saveStructure">${icon('layout',15)}保存为个人版式</button><button class="link" data-act="new">我的版式 ${icon('right',14)}</button></div>
    <button class="reset btn" data-act="reset">${icon('reset',15)}恢复默认样式</button>`
}
function field(label,value,key,max=160,placeholder=''){
  return `<label class="field">${esc(label)}<input type="text" maxlength="${max}" value="${esc(value)}" data-field="${key}" placeholder="${esc(placeholder||'请输入'+label)}"></label>`
}
function personalForm(){
  const p=doc.person
  const inputs=Object.entries(personal).map(([k,label])=>field(label,p[k],k))
  return `<div class="edit-head"><h3>${icon('user',16)}基本信息</h3></div>
    <div class="photo">${p.photo?`<img src="${esc(p.photo)}" alt="简历头像">`:icon('user',35)}
    <div><button class="btn" data-act="photo">${icon('upload',15)}${p.photo?'更换':'上传'}照片</button>
    ${p.photo?button('clearPhoto','trash','移除照片'):''}
    <p>支持 JPG、PNG、WebP</p></div></div>
    ${inputs.slice(0,6).join('')}<div class="pair">${inputs.slice(6,8).join('')}</div>
    <details ${p.more.length||p.status||p.birth||p.site?'open':''}><summary>更多信息</summary>${inputs.slice(8).join('')}
    ${p.more.map((m,i)=>`<div class="pair more" data-more="${i}">${field('名称',m.key,'key',20)}${field('内容',m.value,'value')}${button('delMore','x','移除信息',`data-i="${i}"`)}</div>`).join('')}
    <button class="add" data-act="more">${icon('plus')}新增信息</button></details>`
}
function sectionForm(s){
  const [name,symbol]=kinds[s.kind], multiple=isRepeated(s)
  const [title,sub]=itemLabels(s)
  return `<div class="edit-head"><h3>${icon(symbol,16)}${esc(s.name||name)}</h3>
    <div class="row">${button('toggle',s.hidden?'hide':'eye',s.hidden?'显示模块':'隐藏模块','data-id="'+s.id+'"')+button('delete','trash','删除模块')}</div></div>
    ${s.hidden?'<button data-act="toggle" data-id="'+s.id+'" class="notice">模块已隐藏，点击恢复显示</button>':''}
    ${field('模块标题',s.name,'name',32,name)}
    ${segRow('format','内容格式',{paragraph:'段落',list:'圆点',number:'编号',tags:'标签',columns:'双列'},sectionFormat(s),'field')}
    ${multiple?segRow('align','条目布局',{inline:'同行显示',stack:'标题分行',timeFirst:'时间在前'},s.align||'inline','field'):''}
    <label class="switch"><span>从新的一页开始</span><input type="checkbox" data-field="pageBreak" ${s.pageBreak?'checked':''}></label>
    <div class="module-actions">${multiple?'<button class="link" data-act="renameLabels">'+icon('pen',14)+'修改字段名</button>':'<button class="link" data-act="structureItem">'+icon('layers',14)+'转为多条经历</button>'}
    <button class="link" data-act="duplicateSection">${icon('copy',14)}复制模块</button></div>
    ${s.items.map((item,i)=>`<div class="item" data-index="${i}">
      ${multiple?`<div class="between"><b>第 ${i+1} 条</b><div class="row">${button('duplicateItem','copy','复制条目')}
      ${s.items.length>1?button('itemUp','up','上移',i?'':'disabled')+button('itemDown','down','下移',i<s.items.length-1?'':'disabled')+button('delItem','trash','删除这条经历'):''}</div></div>
      ${field(title,item.title,'title',64)}${field(sub,item.sub,'sub',64)}
      <div class="pair">${field('开始时间',item.from,'from',16,'2022.06')}${field('结束时间',item.to,'to',16,'至今')}</div>
      ${field('相关链接',item.link||'','link',512,'https://…（选填）')}`:''}
      <div class="field description"><div class="between"><label for="description-${i}">${multiple?'经历描述':'详细内容'}</label>
        <div class="formatting" role="group" aria-label="选中文字设置格式">
          <button data-act="formatText" data-marker="**" title="加粗 (⌘/Ctrl B)" aria-label="加粗"><b>B</b></button>
          <button data-act="formatText" data-marker="~~" title="斜体 (⌘/Ctrl I)" aria-label="斜体"><em>I</em></button>
          <button data-act="formatText" data-marker="__" title="下划线 (⌘/Ctrl U)" aria-label="下划线"><u>U</u></button>
        </div></div>
        <textarea id="description-${i}" maxlength="20000" rows="${multiple?6:10}" data-field="text" placeholder="每行填写一项内容，选中文字可设置格式">${esc(item.text)}</textarea>
      </div>
    </div>`).join('')}
    ${multiple?'<button data-act="addItem" class="add">'+icon('plus')+'添加经历</button>':''}`
}
function drawPanel(){
  $$('.tabs button').forEach(btn=>btn.classList.toggle('active',btn.dataset.act===mode))
  panel.className=mode
  panel.innerHTML=mode==='style'?settings():active==='basic'?personalForm():sectionForm(currentSection())
  if(mode==='style')paintTemplates(panel)
  markExamples()
}
function openPanel(tab,id=active,index){
  active=id
  mode=tab
  if(matchMedia('(max-width:850px)').matches)document.body.dataset.drawer='panel'
  else delete document.body.dataset.drawer
  drawSide()
  drawPanel()
  panel.scrollTop=0
  const item=index==null?null:$('.item[data-index="'+index+'"]')
  if(item) panel.scrollTop=item.offsetTop-20
}
panel.addEventListener('input',event=>{
  const input=event.target
  const {style,field}=input.dataset
  if(!style&&!field)return
  snapshot(input)
  if(style){
    const val=input.type==='range'?Number(input.value):input.value
    doc.style[style]=val
    if(input.type==='range'){
      input.style.setProperty('--p',(val-input.min)/(input.max-input.min)*100+'%')
      input.nextElementSibling.value=val+scaleUnit(style)
    }
    if(style==='color'){
      input.parentElement.style.background=val
      const hex=$('.color-hex',panel)
      if(hex)hex.textContent=val
      $$('.colors button').forEach(btn=>{btn.replaceChildren();btn.setAttribute('aria-pressed','false')})
    }
  }else{
    const idx=input.closest('.item')?.dataset.index
    const extra=input.closest('.more')?.dataset.more
    const obj=active==='basic'?(extra==null?doc.person:doc.person.more[extra]):idx==null?currentSection():currentSection().items[idx]
    if(active==='basic' && field==='name' && (doc.title==='未命名简历'||doc.title===obj.name.trim()+'的简历')){
      const name=input.value.trim()
      doc.title=name?name.slice(0,28)+'的简历':'未命名简历'
    }
    obj[field]=input.type==='checkbox'?input.checked:input.value
    if(field==='format')obj.bullets=input.value==='list'
    if(field==='name' && active!=='basic'){
      drawSide()
      $('.edit-head h3',panel).innerHTML=icon(kinds[obj.kind][1],16)+esc(input.value||kinds[obj.kind][0])
    }
  }
  drawPaper()
  if(style)scheduleTemplates()
  save()
})
panel.addEventListener('change',e=>{
  lastInput=null
  if(e.target.type==='color')drawPanel()
})
panel.addEventListener('focusin',e=>{
  if(mode==='edit')reveal(active,e.target.closest('.item')?.dataset.index)
})

function modal(title,body,buttons='',cls=''){
  dialog.className=cls
  dialog.innerHTML=`<div class="between"><h2 id="dialogTitle">${title}</h2>${button('close','x','关闭')}</div>${body}${buttons?'<footer><button class="btn" data-act="close">取消</button>'+buttons+'</footer>':''}`
  if(!dialog.open)dialog.showModal()
}
function promptText(title,label,initial,done){
  modal(title,field(label,initial,'prompt',32),'<button class="btn blue" data-act="confirm">确定</button>')
  const input=$('input',dialog)
  input.select()
  const ok=$('[data-act="confirm"]',dialog)
  ok.onclick=()=>{
    if(!input.value.trim()){input.focus();return}
    dialog.close()
    done(input.value.trim())
  }
  input.onkeydown=e=>{if(e.key==='Enter'&&!e.isComposing)ok.click()}
}
function verify(title,content,action,done){
  modal(title,'<p>'+esc(content)+'</p>',`<button class="btn blue" data-act="confirm">${action}</button>`)
  $('[data-act="confirm"]',dialog).onclick=()=>{dialog.close();done()}
}
function setCurrentFile(next){
  shelf.select(next?.id||'')
  file=next
  doc=next?.content||createDoc()
  starting=!file
  saved=true
  temporary=conflict=false
  stack.length=future.length=0
  lastInput=null
  active='basic'
  mode='edit'
}
function activate(next){
  setCurrentFile(next)
  dialog.close()
  if(isPreview())togglePreview()
  delete document.body.dataset.drawer
  enterEditor()
  viewport.scrollTop=panel.scrollTop=0
}
function loadFile(next){
  try{
    if(!saved&&!starting&&JSON.stringify(doc)!==JSON.stringify(next)){
      return storageHelp()
    }
    activate(shelf.create(next))
    toast('已创建「'+next.title+'」')
  }catch{storageHelp()}
}
function showManager(){
  modal('管理模块',doc.sections.map((s,i)=>`<div class="manage-line" data-i="${i}">${icon(kinds[s.kind][1])}<span>${esc(s.name||kinds[s.kind][0])}</span>
    ${button('moveUp','up','上移',i?'':'disabled')}${button('moveDown','down','下移',i<doc.sections.length-1?'':'disabled')}
    ${button('toggle',s.hidden?'hide':'eye',s.hidden?'显示模块':'隐藏模块','data-id="'+s.id+'"')}
    ${button('delete','trash','删除模块','data-id="'+s.id+'"')}</div>`).join('')+
    '<button class="add" data-act="add">'+icon('plus')+'添加模块</button>')
}
function addSection(kind,name){
  if(doc.sections.length>=40)return toast('最多可添加 40 个模块')
  const s=makeSection(kind,'s'+Date.now())
  if(name)s.name=name
  doc.sections.push(s)
  active=s.id
  openPanel('edit')
}
function reorder(arr,from,to){
  if(from<0||to<0||from===to||from>=arr.length||to>=arr.length)return
  modify(()=>arr.splice(to,0,...arr.splice(from,1)))
}
function download(blob,ext,title=doc.title){
  const url=URL.createObjectURL(blob)
  const a=document.createElement('a')
  a.href=url
  a.download=title+'.'+ext
  a.click()
  setTimeout(()=>URL.revokeObjectURL(url),10000)
}
async function exportPDF(btn){
  if(!$('.piece',sheets))return toast('请先填写简历内容')
  const label=btn.innerHTML
  const filename=doc.title
  btn.disabled=true
  btn.textContent='正在生成…'
  try{
    const local=['127.0.0.1','localhost','[::1]'].includes(location.hostname)
    if(!local)throw Error()
    const response=await fetch('/pdf',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(doc),signal:AbortSignal.timeout(30000)})
    if(!response.ok||response.headers.get('Content-Type')!=='application/pdf')throw Error()
    download(await response.blob(),'pdf',filename)
    toast('PDF 已生成')
  }catch{
    modal('保存为 PDF','<p>在打印窗口中选择「另存为 PDF」，纸张设为 A4，关闭页眉和页脚，即可保存当前简历。</p>','<button data-act="print" class="btn blue">打开打印窗口</button>')
  }finally{btn.innerHTML=label;btn.disabled=false}
}
function isPreview(){return document.body.classList.contains('preview')}
function togglePreview(){
  const state=document.body.classList.toggle('preview')
  $('.preview-btn').innerHTML=state?icon('edit')+'<span>返回编辑</span>':icon('eye')+'<span>预览</span>'
  delete document.body.dataset.drawer
  if(state){priorZoom=zoom;zoom='width'}
  else zoom=priorZoom
  drawPaper()
  updateBar()
}
function closeMenu(){
  $('#fileMenu').hidden=true
  $('#doc').setAttribute('aria-expanded','false')
}
const actions={
  home(){
    if(onSite()&&!$('#landing').hidden)$('#landing').scrollTop=0
    else location.hash='home'
  },
  editor(){enterEditor()},
  menu(){
    const el=$('#fileMenu')
    el.hidden=!el.hidden
    $('#doc').setAttribute('aria-expanded',String(!el.hidden))
  },
  rename(){promptText('重命名简历','简历名称',doc.title,value=>modify(()=>doc.title=value,false))},
  new(){openBuilder()},
  sample(){loadFile(createDoc())},
  backup(){download(new Blob([JSON.stringify(doc,null,2)],{type:'application/json'}),'json')},
  import(){$('#restore').click()},
  export(btn){
    if(sampleIssues(doc).length)showReview(true)
    else exportPDF(btn)
  },
  print(){
    dialog.close()
    const title=document.title
    document.title=doc.title
    window.print()
    document.title=title
  },
  help(){
    modal('使用帮助',`<div class="tips">
      <h3>编辑简历</h3><p>点击简历中的文字或从模块列表选择一项，即可填写内容。空白字段会自动省略。</p>
      <h3>调整顺序和样式</h3><p>拖动模块排序，或点击模块列表旁的设置按钮管理顺序和显隐。点击缩放百分比可让纸张适应窗口宽度。</p>
      <h3>保留不同版本</h3><p>在「我的简历」中为不同岗位复制简历。每份简历保留最近 12 个自动版本，也能手动保存版本。简历都保存在此浏览器，清除数据前请逐份备份。</p>
      <h3>快捷键</h3><p>⌘ / Ctrl + Z 撤销，加入 Shift 可重做。⌘ / Ctrl + S 备份，Esc 退出预览。</p></div>`)
  },
  undo(){historyStep(stack,future)},
  redo(){historyStep(future,stack)},
  preview:togglePreview,
  minus(){setZoom(Math.max(.25,+(scale-.1).toFixed(2)))},
  plus(){setZoom(Math.min(1.8,+(scale+.1).toFixed(2)))},
  fit(){setZoom('width')},
  fitPage(){setZoom(zoom==='page'?'width':'page')},
  side(){document.body.dataset.drawer='side'},
  closePanel(){delete document.body.dataset.drawer},
  style(){openPanel('style')},
  edit(){openPanel('edit')},
  select(btn){openPanel('edit',btn.dataset.id);reveal(active)},
  manage:showManager,
  toggle(btn){
    const s=doc.sections.find(v=>v.id===btn.dataset.id)
    modify(()=>s.hidden=!s.hidden)
    if(dialog.open)showManager()
  },
  delete(btn){
    const id=btn.dataset.id||active
    const s=doc.sections.find(v=>v.id===id)
    verify('删除模块','确定删除「'+(s.name||kinds[s.kind][0])+'」及其全部内容吗？','删除',()=>{
      modify(()=>{
        doc.sections.splice(doc.sections.indexOf(s),1)
        if(id===active)active='basic'
      })
    })
  },
  moveUp(btn){const i=+btn.parentElement.dataset.i;reorder(doc.sections,i,i-1);showManager()},
  moveDown(btn){const i=+btn.parentElement.dataset.i;reorder(doc.sections,i,i+1);showManager()},
  add(){
    const choices=Object.entries(kinds).filter(([key])=>key==='custom'||key!=='basic'&&!doc.sections.some(s=>s.kind===key))
    modal('添加模块','<div class="new-choices">'+choices.map(([key,[name,symbol]])=>`<button class="btn" data-act="create" data-key="${key}">${icon(symbol)}${name}</button>`).join('')+'</div>')
  },
  create(btn){
    const kind=btn.dataset.key
    dialog.close()
    if(kind==='custom')customModuleDialog()
    else modify(()=>addSection(kind))
  },
  photo(){$('#photo').click()},
  clearPhoto(){modify(()=>doc.person.photo='')},
  more(){
    if(doc.person.more.length>=15)return toast('最多可新增 15 条信息')
    modify(()=>doc.person.more.push({key:'',value:''}))
    panel.scrollTop=panel.scrollHeight
  },
  delMore(btn){modify(()=>doc.person.more.splice(+btn.dataset.i,1))},
  addItem(){
    const items=currentSection().items
    if(items.length>=40)return toast('单个模块最多添加 40 条经历')
    modify(()=>items.push(blankItem()))
    panel.scrollTop=$$('.item',panel).at(-1).offsetTop-10
  },
  itemUp(btn){const i=+btn.closest('.item').dataset.index;reorder(currentSection().items,i,i-1)},
  itemDown(btn){const i=+btn.closest('.item').dataset.index;reorder(currentSection().items,i,i+1)},
  delItem(btn){
    const i=+btn.closest('.item').dataset.index
    verify('删除经历','确定删除这条经历吗？','删除',()=>modify(()=>currentSection().items.splice(i,1)))
  },
  templates(){
    dialog.close()
    if(location.hash==='#templates')$('.cat-scroll',gallery).scrollTop=0
    else location.hash='templates'
  },
  template(btn){
    dialog.close()
    const [key,,color] =templates.find(([k])=>k===btn.dataset.key)
    if( key!==doc.style.template)modify(()=>Object.assign(doc.style,{template:key,color}))
  },
  color(btn){modify(()=>doc.style.color=btn.dataset.color)},
  setSeg(btn){
    const {segType,segKey,segVal}=btn.dataset
    if(segType==='style'){
      if(doc.style[segKey]===segVal)return
      modify(()=>doc.style[segKey]=segVal)
      scheduleTemplates()
    }else if(segType==='field'){
      const s=currentSection()
      if(!s)return
      modify(()=>{
        s[segKey]=segVal
        if(segKey==='format')s.bullets=segVal==='list'
      })
    }
  },
  toggleDesk(){
    const dark=document.body.classList.toggle('desk-dark')
    const btn=$('.desk-toggle')
    if(btn){
      btn.innerHTML=icon(dark?'sun':'moon',15)
      btn.title=dark?'切换柔和暖色画布':'切换暗色专注画布'
    }
    try{localStorage.setItem('zhishangjian.desk',dark?'dark':'light')}catch{}
  },
  reset(){modify(()=>doc.style={...defaults});toast('已恢复默认样式')},
  close(){dialog.close()}
}
document.addEventListener('click',event=>{
  const btn=event.target.closest('[data-act]')
  if(btn?.dataset.act!=='menu')closeMenu()
  if(event.target===dialog){
    const r=dialog.getBoundingClientRect()
    if(event.clientX<r.left||event.clientX>r.right||event.clientY<r.top||event.clientY>r.bottom)dialog.close()
    return
  }
  if(btn){ actions[btn.dataset.act]?.(btn);return }
  if(event.target.closest('#sheets a')&&!isPreview())event.preventDefault()
  const block=event.target.closest('.piece')
  if(block&&!isPreview()&&sheets.contains(block)){
    const key=event.target.closest('[data-target]')?.dataset.target||
      (block.matches('.desc,.groups')?'text':block.matches('.work-link')?'link':block.matches('.entry')?'title':'name')
    focusField({id:block.dataset.id,index:block.dataset.index,key,line:event.target.closest('[data-line]')?.dataset.line})
  }
})
document.addEventListener('keydown',e=>{
  if(dialog.open||e.isComposing)return
  if(onSite()){
    if(!gallery.hidden){
      if(e.key==='Escape'&&browse.detail)actions.backCatalog()
      else if(!browse.detail&&e.key==='/'&&!e.target.matches('input,textarea,select')){
        e.preventDefault();catalogSearch.focus()
      }else if(browse.detail&&!e.target.matches('input,textarea,select')){
        const idx=browse.items.indexOf(browse.detail)
        if(e.key==='ArrowLeft'&&idx>0)actions.previousTemplate()
        else if(e.key==='ArrowRight'&&idx<browse.items.length-1)actions.nextTemplate()
      }
    }
    return
  }
  if(e.key==='Escape'){
    closeMenu()
    actions.closePanel()
    if(isPreview())togglePreview()
  }
  if((e.key==='Enter'||e.key===' ')&&e.target.matches('.piece')){e.preventDefault();e.target.click()}
  if(!e.ctrlKey&&!e.metaKey)return
  const key=e.key.toLowerCase() 
  if(key==='s'){e.preventDefault();actions.backup()}
  if(e.target.matches('#panel textarea')&&['i','b','u'].includes(key)){
    e.preventDefault()
    const marker={i:'~~',b:'**',u:'__'}[key]
    formatSelected(e.target,marker)
    return
  }
  if(e.target.matches('input,textarea,select'))return
  if(key==='z'||key==='y'){e.preventDefault();(e.shiftKey||key==='y'?actions.redo:actions.undo)()}
})
$('#photo').onchange=async event=>{
  const file=event.target.files[0]
  if(!file)return
  event.target.value=''
  if(!['image/jpeg','image/png','image/webp'].includes(file.type)||file.size>15*1024*1024)return toast('请选择 15 MB 以内的 JPG、PNG 或 WebP 照片')
  try{
    const originalDoc=doc
    const img=await createImageBitmap(file)
    const canvas=document.createElement('canvas')
    const ratio=Math.min(1,720/Math.max(img.width,img.height))
    canvas.width=Math.max(1,img.width*ratio)
    canvas.height=Math.max(1,img.height*ratio)
    const ctx=canvas.getContext('2d')
    ctx.fillStyle='#fff'
    ctx.fillRect(0,0,canvas.width,canvas.height)
    ctx.drawImage(img,0,0,canvas.width,canvas.height)
    img.close()
    if(doc!==originalDoc)return
    modify(()=>doc.person.photo=canvas.toDataURL('image/jpeg',.91))
  }catch{toast('无法读取该照片，请更换文件')}
}
$('#restore').onchange=async e=>{
  const file=e.target.files[0]
  if(!file)return
  e.target.value=''
  try{
    if(file.size>4000000)throw Error()
    loadFile(parseDoc(await file.text()))
  }catch{toast('请导入「纸上见」的 JSON 简历备份')}
}
const nav=$('#modules')
function endDrag(){
  $$('.drop-top,.drop-bottom,.dragging',nav).forEach(el=>el.classList.remove('drop-top','drop-bottom','dragging'))
}
nav.ondragstart=e=>{
  const row=e.target.closest('[draggable]')
  if(!row)return
  dragId=row.dataset.module
  e.dataTransfer.effectAllowed='move'
  e.dataTransfer.setData('text/plain',dragId)
  row.classList.add('dragging')
}
nav.ondragover=e=>{
  const target=e.target.closest('[draggable]')
  $$('.drop-top,.drop-bottom',nav).forEach(el=>el.classList.remove('drop-top','drop-bottom'))
  if(!target||!dragId||dragId===target.dataset.module)return
  e.preventDefault()
  target.classList.add(e.clientY<target.getBoundingClientRect().top+target.offsetHeight/2?'drop-top':'drop-bottom')
}
nav.ondrop=e=>{
  e.preventDefault()
  const target=e.target.closest('[draggable]')
  if(!target||!dragId)return
  const ids=doc.sections.map(s=>s.id)
  const i=ids.indexOf(dragId), j=ids.indexOf(target.dataset.module)
  if(j!==i)reorder(doc.sections,i,j+(target.classList.contains('drop-bottom')?1:0)-(i<j?1:0))
  endDrag()
  dragId=null
}
nav.ondragend=()=>{dragId=null;endDrag()}
viewport.addEventListener('scroll',updateCount)
new ResizeObserver(resizeSheet).observe(viewport)
for(const width of [850,1100]){
  matchMedia('(max-width:'+width+'px)').addEventListener('change',actions.closePanel)
}
// Initialize after registering the workspace controls.

function storageHelp(){
  modal('草稿尚未保存','<p>请先下载当前内容作为备份。浏览器空间不足或存储被禁用时，可以继续编辑并手动备份。</p>',
    '<button class="btn blue" data-act="safeBackup">下载备份</button>')
}
function dateLabel(time){
  return new Date(time).toLocaleString('zh-CN',{year:'numeric',month:'2-digit',day:'2-digit',hour:'2-digit',minute:'2-digit',second:'2-digit',hour12:false})
}
const resumes=$('#resumes'), resumeEntries=$('#resume-entries')
const viewPreference='zhishangjian.resumeView'
function setResumeView(view){
  resumeEntries.dataset.view=view
  for(const b of $$('.resume-switch button'))b.setAttribute('aria-pressed',b.dataset.view===view)
  $$('.resume-paper',resumeEntries).forEach(previewScale)
}
try{if(localStorage.getItem(viewPreference)==='grid')setResumeView('grid')}catch{}
function resumeCard(r){
  const title=esc(r.title||'未命名简历')
  const date=new Date(r.created||r.updated).toLocaleDateString('zh-CN')
  return `<article class="resume-card" data-file="${esc(r.id)}">
    <button class="resume-cover" data-act="switchFile" aria-label="打开${title}">
      <div class="resume-paper" aria-hidden="true" inert></div>
    </button>
    <div class="resume-body">
      <div class="resume-title">
        <h2><button data-act="switchFile" title="${title}">${title}</button></h2>
        ${r.id===file?.id?`<button class="resume-versions" data-act="versions">${icon('reset',15)}历史版本</button>`:''}
      </div>
      <small>${r.created?'创建于':'更新于'} ${date}</small>
      <div class="resume-role">求职意向<strong>${esc(r.role||'暂未填写')}</strong></div>
      <div class="resume-actions">
        <button class="btn blue" data-act="switchFile">${icon('edit')}编辑</button>
        <button class="btn" data-act="renameFile">${icon('pen')}重命名</button>
        <button class="btn" data-act="copy">${icon('copy')}复制</button>
        <button class="btn" data-act="removeFile">${icon('trash')}删除</button>
      </div>
    </div>
  </article>`
}
function showLibrary(){
  let entries
  try{entries=shelf.list()}catch{
    resumeEntries.innerHTML='<p>无法读取简历，请检查浏览器是否允许本地存储。</p>'
    $('#resume-count').textContent=''
    $('.resumes-empty').hidden=true
    return
  }
  $('#resume-count').textContent=entries.length+' 份'
  $('.resumes-empty').hidden=!!entries.length
  resumeEntries.innerHTML=entries.map(resumeCard).join('')
  for(const card of resumeEntries.children){
    const root=$('.resume-paper',card)
    try{
      const data=shelf.load(card.dataset.file,false).content
      paintPreview(root,data,true)
      if(!$('.piece',root))root.innerHTML=`<span>${icon('filePlus',32)}空白简历</span>`
    }catch{
      root.textContent='预览不可用'
    }
  }
}
function showVersions(){
  const entries=file?.versions||[]
  modal('历史版本',`<div class="between version-head"><b>${esc(doc.title)}</b><button class="btn" data-act="pin">${icon('plus',16)}保存版本</button></div>
    <p class="footnote">自动保留最近 12 个版本，另存的命名版本会一直保留在此浏览器。</p>
    ${entries.map((v,i)=>`<div class="record" data-version="${i}">
      <button class="record-title" data-act="viewVersion"><strong>${esc(v.name)}</strong><small>${dateLabel(v.time)} · ${esc(v.content.title)}</small></button>
      <button class="link" data-act="viewVersion">查看 ${icon('right',15)}</button>
    </div>`).join('')||'<p class="empty">还没有历史版本</p>'}`,'','library')
}
function copyToNew(source){
  promptText('复制为新版本','简历名称',source.title.slice(0,27)+' · 副本',name=>{
    try{
      const next=structuredClone(source)
      next.title=name
      const copy=shelf.create(next)
      if(resumes.hidden)activate(copy)
      else{showLibrary();resumes.scrollTop=0}
      toast('已创建副本，原简历已保留')
    }catch{storageHelp()}
  })
}
function getFile(btn){
  const id=btn.closest('[data-file]')?.dataset.file
  if(!id)return file
  try{
    const target=shelf.load(id)
    if(target){
      if(id!==file?.id)return target
      if(saved&&file.stamp!==target.stamp)setCurrentFile(target)
      return file
    }
  }catch{}
  showLibrary()
  toast('无法读取这份简历，请检查本地数据')
  return null
}
function focusField({id,index,key,line,value}){
  dialog.close()
  if(isPreview())togglePreview()
  openPanel('edit',id,index)
  const group=index==null?panel:$('.item[data-index="'+index+'"]',panel)
  if(!group)return
  const el=key==='photo'?$('[data-act="photo"]',panel):key.startsWith('more')?$('[data-more="'+key.slice(4)+'"] [data-field="value"]',panel):$('[data-field="'+key+'"]',group)
  if(!el)return
  const details=el.closest('details')
  if(details)details.open=true
  el.focus({preventScroll:true})
  const r=el.getBoundingClientRect(), bounds=panel.getBoundingClientRect()
  if(r.top<bounds.top+20||r.bottom>bounds.bottom-16) panel.scrollTop+=r.top-bounds.top-60
  if(key==='text'){
    const text=el.value
    const pos=value?Math.max(0,text.indexOf(value)):line==null?0:text.split('\n').slice(0,+line).reduce((a,v)=>a+v.length+1,0)
    const end=value?pos+value.length:text.indexOf('\n',pos)
    el.setSelectionRange(Math.max(0,pos),end<0?text.length:end)
    el.scrollTop=Math.max(0,(text.slice(0,pos).split('\n').length-2)*parseFloat(getComputedStyle(el).lineHeight))
  }else if(el.matches('input[type=text]'))el.select()
}
function markExamples(){
  const issues=sampleIssues(doc)
  const review=$('#review')
  review.hidden=mode!=='edit'||!issues.length
  review.innerHTML=icon('help',16)+`<span>还有 ${issues.length} 项示例待核对</span>${icon('right',15)}`
  $$('.sample-label',panel).forEach(tag=>tag.remove())
  if(mode!=='edit')return
  for(const item of issues.filter(v=>v.id===active)){
    const parent=item.index==null?panel:$('.item[data-index="'+item.index+'"]',panel)
    if(!parent)continue
    const el=item.key ==='photo'?$('.photo p',panel):$('[data-field="'+item.key+'"]',parent)?.closest('.field')
    if(!el||$('.sample-label',el))continue
    const label=document.createElement('span')
    label.className='sample-label'
    label.textContent='示例'
    el.prepend(label)
  }
}
let reviewing=[],exportAfter=false
function showReview(beforeExport=false){
  reviewing=sampleIssues(doc)
  exportAfter=beforeExport
  if(!reviewing.length){
    dialog.close()
    if(beforeExport)exportPDF($('[data-act="export"]'))
    else toast('示例已全部核对')
    return
  }
  let previous=''
  const lines=reviewing.map((item,i)=>{
    const heading=item.section===previous?'':`<h3>${esc(item.section)}</h3>`
    previous=item.section
    return `${heading}<div class="check-row" data-issue="${i}">
      <button data-act="jump"><b>${item.label}</b><span>${esc(item.key==='photo'?'示例头像':item.value)}</span>${icon('right',14)}</button>
      <button class="link" data-act="keep">确认保留</button></div>`
  }).join('')
  modal(beforeExport?'导出前核对示例':'核对示例内容',`<p>有 ${reviewing.length} 项与示例一致。点击内容可直接修改，符合实际的项目可以确认保留。</p><div class="issue-list">${lines}</div>`,
    beforeExport?'<button class="btn blue" data-act="exportAnyway">仍然导出 PDF</button>':'<button class="btn blue" data-act="firstIssue">修改第一项</button>','review-dialog')
}
Object.assign(actions,{
  library(){location.hash='resumes'},
  resumeView(btn){
    setResumeView(btn.dataset.view)
    try{localStorage.setItem(viewPreference,btn.dataset.view)}catch{}
  },
  startBlank(){openBuilder()},
  startExample(){save();focusField({id:'basic',key:'name'})},
  switchFile(btn){
    const next=getFile(btn)
    if(!next)return
    if(next===file){dialog.close();if(onSite())enterEditor();return}
    if(!saved)return storageHelp()
    activate(next)
  },
  copy(btn){
    const target=getFile(btn)
    if(target)copyToNew(target.content)
    else if(!btn.closest('[data-file]'))copyToNew(doc)
  },
  renameFile(btn){
    const target=getFile(btn)
    if(!target)return
    if(target===file&&!saved)return storageHelp()
    promptText('重命名简历','简历名称',target.content.title,name=>{
      if(target===file){
        snapshot()
        doc.title=name
        save()
        if(!saved)return storageHelp()
      }
      else{
        shelf.record(target,target.content,'重命名前')
        target.content.title=name
        try{shelf.write(target)}catch{return toast('未能保存，请重新打开简历列表')}
      }
      showLibrary()
      resumes.scrollTop=0
    })
  },
  removeFile(btn){
    const target=getFile(btn)
    if(!target)return
    if(target===file&&!saved)return storageHelp()
    verify('删除简历','将删除「'+target.content.title+'」及其全部历史版本，删除后无法恢复。','删除',()=>{
      try{
        if(shelf.load(target.id,false)?.stamp!==target.stamp){
          showLibrary()
          return toast('简历已在其他窗口变更，请重新确认')
        }
        if(target===file){
          const next=shelf.list().find(r=>r.id!==target.id)
          setCurrentFile(next?shelf.load(next.id):null)
        }
        shelf.remove(target.id)
      }catch{return toast('删除失败，请重新打开简历列表')}
      showLibrary()
      toast('已删除简历')
    })
  },
  versions:showVersions,
  pin(){
    promptText('保存历史版本','版本名称','投递版',name=>{
      if(!file)save() 
      if(!file||!saved)return storageHelp()
      shelf.record(file,doc,name,true)
      save()
      if(saved)showVersions()
      else storageHelp()
    })
  },
  viewVersion(btn){
    const v=file.versions[+btn.closest('[data-version]').dataset.version]
    modal(esc(v.name),`<p>${dateLabel(v.time)} · ${esc(v.content.title)}</p><div id="versionPaper"></div>`,
      '<button class="btn" data-act="versions">历史列表</button><button class="btn blue" data-act="restoreVersion">恢复此版</button>','version-preview')
    paintPreview($('#versionPaper'),v.content)
    $('[data-act="restoreVersion"]',dialog).onclick=()=>{
      dialog.close()
      if(onSite())enterEditor()
      active='basic'
      modify(()=>doc=structuredClone(v.content))
      toast('已恢复历史版本，可撤销')
    }
  },
  safeBackup(){dialog.close();actions.backup()},
  review(){showReview()},
  jump(btn){focusField(reviewing[+btn.parentElement.dataset.issue])},
  firstIssue(){focusField(reviewing[0])},
  keep(btn){
    const item=reviewing[+btn.parentElement.dataset.issue]
    const pos=$('.issue-list').scrollTop
    modify(()=>doc.reviewed.push(item.token),false)
    showReview(exportAfter)
    if(dialog.open&&$('.issue-list'))$('.issue-list').scrollTop=pos
  },
  exportAnyway(){dialog.close();exportPDF($('[data-act="export"]'))}
})
$('#saveStatus').onclick=()=>{
  if(conflict)copyToNew(doc)
  else if(!saved)storageHelp()
}

function previewScale(root){
  if(!root.clientWidth)return
  const factor=root.clientWidth/794
  root.style.setProperty('--scale',factor)
  for(const page of $$('.page-wrap',root))page.style.height=1123*factor+'px'
}
function paintPreview(root,data,firstOnly=false){
  const pages=renderSheets(data,root)
  if(firstOnly)while(root.childElementCount>1)root.lastChild.remove()
  previewScale(root)
  return pages
}
function paintTemplates(root){
  for(const choice of $$('.choice',root)){
    const key=choice.dataset.key
    const selected=key===doc.style.template
    const style={...doc.style,template:key,color:selected?doc.style.color:templates.find(t=>t[0]===key)[2]}
    const mini=$('.mini',choice)
    const pages=paintPreview(mini,{...doc,style},true)
    choice.title=templates.find(t=>t[0]===key)[1]+' · '+pages+' 页'
    const previous=$('.mini-count',choice)
    if(previous)previous.remove()
    if(pages>1)mini.insertAdjacentHTML('afterend','<small class="mini-count">'+pages+' 页</small>')
  }
}
let templateTimer
function scheduleTemplates(){
  clearTimeout(templateTimer)
  templateTimer=setTimeout(()=>{if(mode==='style')paintTemplates(panel)},150)
}
window.addEventListener('resize',()=>{
  for(const el of $$('.mini,#versionPaper,.fit-sheet'))previewScale(el)
})
// Test candidate styles at actual paper size. Never modify the live draft while measuring.
function suggestStyle(){
  const test=document.createElement('div')
  test.className='measurement'
  document.body.append(test)
  const base=doc.style
  const limits={gap:Math.min(12,base.gap),line:Math.min(1.4,base.line),margin:Math.min(32,base.margin),size:Math.min(14,base.size)}
  const tryFit=style=>renderSheets({...doc,style},test)===1&&$('.sheet-inner',test).scrollHeight<=$('.sheet-inner',test).clientHeight+1
  try{
    if(!tryFit({...base,...limits}))return null
    let current={...base}
    for(const k of ['gap','line','margin','size']){
      const step={gap:2,line:.1,margin:2,size:.5}[k]
      while(current[k]>limits[k]){
        current[k]=Math.max(limits[k],+(current[k]-step).toFixed(1))
        if(tryFit(current)){
          // Restore as much whitespace as possible after a change that affects line wrapping.
          for(const prior of ['gap','margin','line','size']){
            const delta=prior==='line'?.1:prior==='size'?.5:1
            while(current[prior]<base[prior]){
              const back={...current,[prior]:Math.min(base[prior],+(current[prior]+delta).toFixed(1))}
              if(!tryFit(back))break
              current=back
            }
          }
          return current
        }
      }
    }
    return null
  }finally{test.remove()}
}
actions.compact=()=>{
  const total=sheets.childElementCount
  if(total<=1)return toast('当前简历已在一页内')
  if(doc.sections.some(s=>s.pageBreak&&!s.hidden&&hasContent(s)))return toast('已设置手动分页，请先取消模块的「从新的一页开始」')
  const next=suggestStyle()
  if(!next){
    modal('建议保留 '+total+' 页','<p>在可读的字号和间距下，当前内容无法放进一页。可以精简经历描述，或隐藏与岗位无关的模块后再试。</p>',
      '<button class="btn blue" data-act="manage">管理模块</button>')
    return
  }
  const names={gap:'模块间距',line:'行间距',margin:'页边距',size:'字号'}
  const changes=Object.keys(names).filter(k=>next[k]!==doc.style[k]).map(k=>names[k]+' '+doc.style[k]+' → '+next[k]+(k==='line'?'':' px'))
  modal('适配一页',`<div class="fit-grid">
    <div><b>当前 · ${total} 页</b><div class="fit-sheet"></div></div>
    <div><b>调整后 · 1 页</b><div class="fit-sheet"></div></div></div>
    <div class="diff">${changes.map(t=>'<span>'+t+'</span>').join('')}</div><p class="footnote">仅调整排版，保留全部内容。应用后可撤销。</p>`,
    '<button class="btn blue" data-act="applyFit">应用排版</button>','fit-dialog')
  const [before,after]=$$('.fit-sheet',dialog)
  paintPreview(before,doc)
  paintPreview(after,{...doc,style:next})
  $('[data-act="applyFit"]',dialog).onclick=()=>{
    dialog.close()
    modify(()=>doc.style=next)
    viewport.scrollTop=0
    toast('已适配一页，可撤销')
  }
}
// A template can supply a new example file or just the layout for the open draft.
const gallery=$('#catalog')
const filters=['全部','Java','后端开发','前端开发','AI应用开发','大模型算法','Go','C++','嵌入式','测试开发','Python','数据分析','产品经理','运营','设计','大学生']
const stages=['全部','校招','实习','社招']
const pageSize=8
let browse
function filterBar(label,kind,labels){
  return `<div class="catalog-filter" role="group" aria-label="${label}"><b>${label}</b><div>${labels.map(tag=>`<button data-act="filterCatalog" data-filter="${kind}" data-value="${tag}" aria-pressed="${tag===browse[kind]}">${tag}</button>`).join('')}</div></div>`
}
const catalogScroll=$('.cat-scroll',gallery)
const catalogSearch=$('.cat-search input',gallery)
catalogSearch.oninput=()=>{browse.query=catalogSearch.value;browse.page=1;listTemplates()}

// Keep the list position and filters in this tab's history, separate from the resume.
function catalogState(){
  const {stage,tag,query,page,own,fromEditor}=browse
  return {stage,tag,query,page,own,fromEditor}
}
function catalogModes(){
  return `<button data-act="catalogMode" data-mode="sample" aria-pressed="${!browse.own}">岗位示例</button>
    <button data-act="catalogMode" data-mode="own" aria-pressed="${browse.own}" ${browse.hasContent?'':'disabled title="当前简历为空"'}>我的内容</button>`
}
function openCatalog(key,fromEditor){
  const state=history.state||{}
  fromEditor=state.fromEditor??fromEditor
  const fresh=starting&&!fromEditor
  const hasContent=!fresh&&!!blocks(doc).length
  browse={stage:state.stage||'全部',tag:state.tag||'全部',query:state.query||'',page:state.page||1,
    fromEditor,fresh,hasContent,own:hasContent&&(state.own??(fromEditor&&!starting)),detail:null}
  $('.resume-edit').hidden=!fromEditor&&starting
  if(key){
    browse.items=matchingTemplates()
    const t=browse.items.find(item=>item.key===key)
    if(t)return showTemplate(t)
    history.replaceState(null,'','#templates')
  }
  document.title='纸上见 · 简历模板库'
  catalogSearch.value=browse.query
  $('.cat-filters .home-width',gallery).innerHTML=filterBar('求职阶段','stage',stages)+filterBar('岗位方向','tag',filters)
  $('.cat-count .cat-modes',gallery).innerHTML=catalogModes()
  listTemplates(state.top,state.focusKey)
}
function layoutDocument(t){
  const style={...doc.style,template:t.key,color:doc.style.template===t.key?doc.style.color:t.color}
  return {...doc,style}
}
function catalogPreview(t){
  return browse.own?layoutDocument(t):roleExample(t.key)
}
function catalogTags(t){
  return `<div class="cat-tags"><span>${t.stage}</span>${t.tags.slice(0,3).map(tag=>'<span>'+tag+'</span>').join('')}</div>`
}
function catalogButtons(t){
  const use=browse.fresh?`<button class="btn" data-act="blankTemplate" data-key="${t.key}">从空白新建</button>`:
    `<button class="btn blue" data-act="applyLayout" data-key="${t.key}" ${t.key===doc.style.template?'disabled':''}>${t.key===doc.style.template?'当前版式':'只换版式'}${icon(t.key===doc.style.template?'check':'arrow',15)}</button>`
  const create=`<button class="btn blue" data-act="useExample" data-key="${t.key}">用示例新建${icon('arrow',15)}</button>`
  const [primary,secondary]=browse.own?[use,create]:[create,use]
  return '<div class="cat-buttons">'+secondary.replace('btn blue','btn')+primary+'</div>'
}
function card(t){
  return `<article class="cat-card" style="--tone:${t.color}">
    <button class="cat-cover" data-key="${t.key}" data-act="inspectTemplate" aria-label="放大预览${t.role}${t.stage}模板">
      <div class="cat-preview" inert aria-hidden="true"></div>
      <span class="enlarge">${icon('eye',16)}放大预览</span>
    </button>
    <div class="cat-info"><h3>${t.role}<span>${t.stage}</span></h3>
      <div class="cat-meta-line"><i></i><span>${t.layout}</span></div>
      <p>${t.description}</p>
      ${catalogButtons(t)}
    </div></article>`
}
function matchingTemplates(){
  const words=browse.query.normalize('NFKC').trim().toLowerCase().split(/\s+/)
  return catalog.filter(t=>{
    const search=[t.role,t.stage,...t.tags,t.layout,t.skills,t.description,t.project,t.team].join(' ').toLowerCase()
    return (browse.stage==='全部'||browse.stage===t.stage)&&(browse.tag==='全部'||t.tags.includes(browse.tag))&&
      words.every(word=>search.includes(word)||search.replace(/\s/g,'').includes(word))
  })
}
function listTemplates(top=0,focusKey=null){
  $('.cat-detail',gallery).hidden=true
  catalogScroll.hidden=false
  browse.items=matchingTemplates()
  history.replaceState({...catalogState(),top,focusKey},'')
  for(const btn of $$('[data-filter]',gallery))btn.setAttribute('aria-pressed',btn.dataset.value===browse[btn.dataset.filter])
  for(const btn of $$('[data-mode]',gallery))btn.setAttribute('aria-pressed',(btn.dataset.mode==='own')===browse.own)
  $('.cat-count strong',gallery).innerHTML='共 <b>'+browse.items.length+'</b> 套模板'
  $('[data-act="resetCatalog"]',gallery).hidden=browse.stage==='全部'&&browse.tag==='全部'&&!browse.query
  const grid=$('.cat-grid',gallery)
  const offset=(browse.page-1)*pageSize
  const batch=browse.items.slice(offset,offset+pageSize)
  grid.innerHTML=batch.map(card).join('')||`<div class="cat-empty">${icon('search',30)}<h3>没有匹配的模板</h3><p>换个关键词，或试试其他求职阶段。</p><button data-act="resetCatalog" class="btn">查看全部模板</button></div>`
  $$('.cat-preview',grid).forEach((root,i)=>{
    const t=batch[i]
    const pages=paintPreview(root,catalogPreview(t),true)
    root.parentElement.title=t.layout+' · '+pages+' 页'
    if(pages>1)root.insertAdjacentHTML('afterend','<span class="cat-total">'+pages+' 页</span>')
  })
  const last=Math.ceil(browse.items.length/pageSize)
  const n=browse.page
  $('.cat-pages',gallery).innerHTML=last<2?'':`<button data-act="catalogPage" data-n="${n-1}" aria-label="上一页" ${n===1?'disabled':''}>${icon('left',16)}</button>
    ${Array.from({length:last},(_,i)=>`<button data-act="catalogPage" data-n="${i+1}" ${n===i+1?'aria-current="page"':''}>${i+1}</button>`).join('')}
    <button data-act="catalogPage" data-n="${n+1}" aria-label="下一页" ${n===last?'disabled':''}>${icon('right',16)}</button>`
  catalogScroll.scrollTop=top
  if(focusKey)$$('.cat-cover',grid).find(btn=>btn.dataset.key===focusKey)?.focus({preventScroll:true})
}
function showTemplate(t){
  const detail=$('.cat-detail',gallery)
  const index=browse.items.indexOf(t)
  browse.detail=t
  detail.hidden=false
  catalogScroll.hidden=true
  document.title=`纸上见 · ${t.role}${t.stage}简历模板`
  history.replaceState({...catalogState(),fromList:history.state?.fromList},'','#templates/'+t.key)
  detail.innerHTML=`<header class="cat-header">
      <button data-act="backCatalog">${icon('left',16)}返回模板库</button>
      <div class="cat-browse">${button('previousTemplate','left','上一套 (←)',index?'':'disabled')}<span>${index+1} / ${browse.items.length}</span>${button('nextTemplate','right','下一套 (→)',index===browse.items.length-1?'disabled':'')}</div>
    </header>
    <div class="cat-detail-stage" style="--tone:${t.color}">
      <div class="cat-compare"><div class="cat-large-area"><div class="cat-large"></div></div>
        <div class="cat-info">
          <h3 tabindex="-1">${t.role} · ${t.stage}</h3>
          ${catalogTags(t)}
          <p>${t.description}</p>
          <div class="cat-modes">${catalogModes()}</div>
          <div class="layout-caption"></div>
          ${catalogButtons(t)}
          <small>${browse.fresh?'从空白新建仅使用模板版式。用示例新建会带入示例内容，投递前请按实际情况修改。':'只换版式会保留当前文字和照片，可撤销。用示例新建会单独保存一份简历。'}</small>
        </div></div>
    </div>`
  const size=paintPreview($('.cat-large',detail),catalogPreview(t))
  $('.layout-caption',detail).innerHTML=`<i></i><span>${t.layout} · A4 · ${size} 页</span>`
  $('h3',detail).focus({preventScroll:true})
}
function byButton(btn){return catalog.find(t=>t.key===btn.dataset.key)}
Object.assign(actions,{
  filterCatalog(btn){browse[btn.dataset.filter]=btn.dataset.value;browse.page=1;listTemplates()},
  catalogPage(btn){browse.page=Number(btn.dataset.n);listTemplates()},
  resetCatalog(){
    Object.assign(browse,{stage:'全部',tag:'全部',query:'',page:1})
    $('.cat-search input',gallery).value=''
    listTemplates()
  },
  catalogMode(btn){
    browse.own=btn.dataset.mode==='own'
    if(browse.detail)showTemplate(browse.detail)
    else listTemplates()
  },
  inspectTemplate(btn){
    const t=byButton(btn)
    history.replaceState({...catalogState(),top:catalogScroll.scrollTop,focusKey:t.key},'')
    history.pushState({fromList:true},'','#templates/'+t.key)
    showTemplate(t)
  },
  previousTemplate(){showTemplate(browse.items[browse.items.indexOf(browse.detail)-1])},
  nextTemplate(){showTemplate(browse.items[browse.items.indexOf(browse.detail)+1])},
  backCatalog(){
    if(history.state?.fromList)history.back()
    else location.hash='templates'
  },
  applyLayout(btn){
    const t=byButton(btn)
    enterEditor()
    if(isPreview())togglePreview()
    const next=layoutDocument(t)
    if(t.key!==doc.style.template)modify(()=>doc.style=next.style)
    if(!blocks(doc).length)openPanel('edit','basic')
    toast('当前版式 · '+t.layout)
  },
  blankTemplate(btn){
    loadFile(blankStructure(roleExample(btn.dataset.key)))
  },
  useExample(btn){
    loadFile(roleExample(btn.dataset.key))
  }
})
window.addEventListener('resize',()=>{
  if(!gallery.hidden)for(const el of $$('.cat-preview,.cat-large',gallery))previewScale(el)
})

// Blank workspace and reusable layouts deliberately omit all personal values.
const structureStore='zhishangjian.structures.v1'
function structures(){
  try{
    return JSON.parse(localStorage.getItem(structureStore)||'[]').map(v=>({name:v.name,doc:parseDoc(v.doc)}))
  }catch{return []}
}
function saveStructures(list){
  try{localStorage.setItem(structureStore,JSON.stringify(list));return true}
  catch{toast('浏览器空间不足，未能保存版式');return false}
}
function blankStructure(source=doc){
  const result=createDoc(false)
  result.style={...source.style}
  result.sections=source.sections.map(s=>({...s,items:[blankItem()]}))
  result.person.more=source.person.more.map(v=>({key:v.key,value:''}))
  return result
}
function blankCanvas(){
  return `<div class="blank-workspace">
    <button data-act="select" data-id="basic" class="starter-id">
      <span><strong>填写姓名和求职意向</strong><small>添加联系方式、个人主页或照片</small></span>
      <span class="id-add">${icon('user',30)}</span>
    </button>
    ${doc.sections.filter(s=>!s.hidden).map(s=>`<button class="starter-section" data-act="select" data-id="${s.id}">
      ${icon(kinds[s.kind][1],20)}<b>${esc(s.name||kinds[s.kind][0])}</b><span></span>${icon('plus',18)}填写</button>`).join('')}
    <button class="add" data-act="add">${icon('plus')}添加模块</button>
  </div>`
}
let builder
function openBuilder(){
  delete document.body.dataset.drawer
  builder={draft:createDoc(false),preset:-1,saved:structures()}
  builder.draft.style.template='plain'
  builder.draft.style.heading='left'
  modal('自定义新建',`<p class="build-intro">先挑选需要的模块，再按想要的顺序排列。创建后可以随时修改。</p>
    <div class="build-presets"></div> 
    <div class="build-cols">
      <div>
        <div class="between"><h3>选择模块</h3><button class="link" data-act="emptyBuild">全部取消</button></div>
        <div class="build-options"></div>
        <div class="build-extra"><input type="text" aria-label="自定义模块名称" maxlength="32" placeholder="自定义模块名称"><select aria-label="自定义模块类型"><option value="text">文本</option><option value="entry">多条经历</option><option value="tags">标签</option><option value="columns">双列清单</option></select><button class="btn" data-act="extraBuild">添加</button></div>
        <div class="build-visual"><h3>页头布局</h3><div class="head-options"></div></div>
        <div class="build-tone"><b>主题色</b><div class="colors"></div></div>
      </div>
      <div class="build-outline">
        <div class="between"><h3>简历顺序</h3><span>上移或下移调整</span></div>
        <div class="outline-list"></div>
      </div>
    </div>`,'<button class="btn blue" data-act="finishBuild">创建空白简历'+icon('arrow',16)+'</button>','builder')
  $('.build-extra input').onkeydown=e=>{
    if(e.key==='Enter'&&!e.isComposing){e.preventDefault();actions.extraBuild()}
  }
  drawBuilder()
}
function drawBuilder(){
  const {draft,saved,preset}=builder
  const modules=draft.sections
  const maxed=modules.length>=40
  $('.build-extra button').disabled=maxed
  $('.build-extra input').disabled=maxed
  $('.build-extra input').placeholder=maxed?'最多添加 40 个模块':'自定义模块名称'
  $('.build-presets').innerHTML=saved.length?`<label>我的版式<select data-presets>
    <option value="-1">从零搭建</option>${saved.map((v,i)=>`<option value="${i}" ${preset===i?'selected':''}>${esc(v.name)}</option>`).join('')}</select></label>
    ${preset>=0?'<button class="link" data-act="removeStructure">删除此版式</button>':''}`:''
  const presets=$('[data-presets]')
  if(presets)presets.onchange=()=>{
    const i=+presets.value
    builder.preset=i
    builder.draft=i<0?createDoc(false):structuredClone(saved[i].doc)
    if(i<0)Object.assign(builder.draft.style,{template:'plain',heading:'left'})
    drawBuilder()
  }
  $('.build-options').innerHTML=Object.entries(kinds).filter(([k])=>!['basic','custom'].includes(k)).map(([k,[label,symbol]])=>{
    const selected=modules.some(s=>s.kind===k)
    return `<button data-act="toggleBuild" ${maxed&&!selected?'disabled':''} data-type="${k}" aria-pressed="${selected}">${icon(symbol,16)}${label}${selected?icon('check',13):''}</button>`
  }).join('')
  $('.outline-list').innerHTML=`<div class="outline-item fixed">${icon('user',16)}<b>基本信息</b><small>固定</small></div>`+modules.map((s,i)=>`<div class="outline-item" data-n="${i}">
    ${icon(kinds[s.kind][1],16)}<b>${esc(s.name||kinds[s.kind][0])}</b>
    ${button('buildUp','up','上移',i?'':'disabled')+button('buildDown','down','下移',i===modules.length-1?'disabled':'')+button('buildRemove','x','移除模块')}
  </div>`).join('')
  const headOptions={left:'左对齐',center:'居中',band:'色块'}
  $('.head-options').innerHTML=Object.entries(headOptions).map(([k,label])=>`<button data-act="headBuild" data-head="${k}" aria-pressed="${draft.style.heading===k||(draft.style.heading==='auto'&&preset<0&&k==='left')}">
    <span class="head-sample ${k}"><i></i><i></i><i></i></span>${label}</button>`).join('')
  const colors=palette.includes(draft.style.color)?palette:[...palette,draft.style.color]
  $('.build-tone .colors').innerHTML=colors.map((c,i)=>`<button aria-label="${['蓝色','深灰','青色','绿色','紫色','橙色','红色','保存的颜色'][i]}" data-act="colorBuild" data-color="${c}" style="--c:${c}" class="color" aria-pressed="${draft.style.color===c}">${draft.style.color===c?icon('check',15):''}</button>`).join('')
  dialog.style.setProperty('--builder-color',draft.style.color)
}
function moveBuilding(btn,delta){
  const i=Number(btn.parentElement.dataset.n), modules=builder.draft.sections
  if(delta===0)modules.splice(i,1)
  else modules.splice(i+delta,0,...modules.splice(i,1))
  drawBuilder()
  $('.outline-list [data-n="'+(i+delta)+'"]')?.scrollIntoView({block:'nearest'})
}
function customModuleDialog(){
  modal('自定义模块',field('模块名称','','customName',32,'例如 开源贡献、讲座分享')+
    `<div class="type-list">
      <label><input type="radio" name="module-type" value="text" checked><span>自由文本<small>段落、项目符号或编号列表</small></span></label>
      <label><input type="radio" name="module-type" value="entry"><span>多条经历<small>标题、副标题、时间、链接和描述</small></span></label>
      <label><input type="radio" name="module-type" value="tags"><span>技能标签<small>每行一个标签，自动换行</small></span></label>
      <label><input type="radio" name="module-type" value="columns"><span>双列清单<small>每行一项，左右并排</small></span></label>
    </div>`,'<button class="btn blue" data-act="finishModule">添加模块</button>')
  $('input',dialog).focus()
  $('input',dialog).onkeydown=e=>{if(e.key==='Enter'&&!e.isComposing)actions.finishModule()}
}
function newCustom(name,type){
  const s=makeSection('custom',newKey())
  s.name=name
  s.repeated=type==='entry'
  s.format=type==='text'?'paragraph':s.repeated?'list':type
  return s
}
function formatSelected(input,marker){
  let a=input.selectionStart,b=input.selectionEnd
  if(a===b){toast('请先选中要设置格式的文字');input.focus();return}
  const value=input.value
  if(a>=2&&value.slice(a-2,a)===marker&&value.slice(b,b+2)===marker){a-=2;b+=2}
  const original=value.slice(a,b)
  const lines=original.split('\n')
  const clean=lines.every(s=>!s.trim()||s.startsWith(marker)&&s.endsWith(marker))
  const result=lines.map(s=>!s.trim()?s:clean?s.slice(2,-2):marker+s+marker).join('\n')
  if(value.length+result.length-original.length>input.maxLength)return toast('文字超过长度限制')
  lastInput=null
  input.setRangeText(result,a,b,'select')
  input.dispatchEvent(new Event('input',{bubbles:true}))
  lastInput=null
  input.focus({preventScroll:true})
}
Object.assign(actions,{
  saveStructure(){
    promptText('保存为个人版式','版式名称',doc.title.slice(0,24)+' · 版式',name=>{
      const list=structures()
      if(list.some(v=>v.name===name))return toast('已有同名版式，请换个名字')
      list.push({name,doc:blankStructure()})
      if(saveStructures(list))toast('已保存结构和样式，可在「自定义新建」使用')
    })
    $('.field',dialog).insertAdjacentHTML('afterend','<p class="footnote">保存模块顺序、字段名称和样式。个人资料、照片和经历内容会留空。</p>')
  },
  removeStructure(){
    const btn=$('[data-act="removeStructure"]',dialog)
    if(!btn.dataset.confirm){btn.dataset.confirm='yes';btn.textContent='确认删除';return}
    const list=builder.saved.filter((_,i)=>i!==builder.preset)
    if(saveStructures(list)){builder.saved=list;builder.preset=-1;drawBuilder()}
  },
  toggleBuild(btn){
    const key=btn.dataset.type
    const modules=builder.draft.sections
    if(modules.some(s=>s.kind===key))builder.draft.sections=modules.filter(s=>s.kind!==key)
    else if(modules.length<40)modules.push(makeSection(key,newKey()))
    drawBuilder()
  },
  emptyBuild(){builder.draft.sections=[];drawBuilder()},
  buildRemove(btn){moveBuilding(btn,0)},
  buildUp(btn){moveBuilding(btn,-1)},
  buildDown(btn){moveBuilding(btn,1)},
  extraBuild(){
    const input=$('.build-extra input')
    if(!input.value.trim()){input.focus();return}
    if(builder.draft.sections.length>=40)return
    builder.draft.sections.push(newCustom(input.value.trim(),$('.build-extra select').value))
    input.value=''
    drawBuilder()
    $('.outline-list').scrollTop=$('.outline-list').scrollHeight
  },
  headBuild(btn){builder.draft.style.heading=btn.dataset.head;drawBuilder()},
  colorBuild(btn){builder.draft.style.color=btn.dataset.color;drawBuilder()},
  finishBuild(){
    if($('.build-extra input').value.trim())actions.extraBuild()
    loadFile(builder.draft)
    if(doc===builder.draft&&!matchMedia('(max-width:850px)').matches)focusField({id:'basic',key:'name'})
  },
  finishModule(){
    const name=$('input',dialog).value.trim()
    if(!name){$('input',dialog).focus();return}
    const section=newCustom(name,$('[name="module-type"]:checked',dialog).value)
    dialog.close()
    if(doc.sections.length>=40)return toast('最多可添加 40 个模块')
    modify(()=>{doc.sections.push(section);active=section.id;mode='edit'})
    focusField({id:active,index:0,key:section.repeated?'title':'text'})
  },
  formatText(btn){formatSelected($('textarea',btn.closest('.item')),btn.dataset.marker)},
  renameLabels(){
    const s=currentSection(), [a,b]=itemLabels(s)
    modal('修改字段名',field('主标题字段',a,'first',40)+field('副标题字段',b,'second',40),
      '<button class="btn blue" data-act="finishLabels">保存</button>')
  },
  finishLabels(){
    const s=currentSection()
    const [a,b]=$$('input',dialog).map(el=>el.value.trim())
    dialog.close()
    modify(()=>{s.mainLabel=a;s.subLabel=b})
  },
  structureItem(){modify(()=>currentSection().repeated=true);actions.renameLabels()},
  duplicateItem(btn){
    const i=+btn.closest('.item').dataset.index
    const items=currentSection().items
    if(items.length>=40)return toast('单个模块最多添加 40 条经历')
    modify(()=>items.splice(i+1,0,structuredClone(items[i])))
    focusField({id:active,index:i+1,key:'title'})
  },
  duplicateSection(){
    if(doc.sections.length>=40)return toast('最多可添加 40 个模块')
    const s=currentSection()
    const copy={...structuredClone(s),id:newKey(),name:(s.name||kinds[s.kind][0]).slice(0,26)+' · 副本'}
    modify(()=>{doc.sections.splice(doc.sections.indexOf(s)+1,0,copy);active=copy.id})
    focusField({id:active,key:'name'})
  }
})

// Home and editor share the current draft, including changes kept only in memory.
function onSite(){return document.body.classList.contains('site')}
function enterEditor(){
  if(onSite()){
    if(!editorRoute())history.pushState(null,'','#editor')
    document.body.classList.remove('site')
    gallery.hidden=true
    resumes.hidden=true
    resumeEntries.replaceChildren()
    document.title='纸上见 · 在线简历编辑器'
  }
  drawSide()
  drawPanel()
  drawPaper()
  updateBar()
}
let heroKey='folio'
function paintHero(key=heroKey,animate=false){
  const el=$('#hero-paper')
  if(!el)return
  heroKey=key
  $$('.showcase-dock button').forEach(btn=>btn.setAttribute('aria-pressed',String(btn.dataset.key===key)))
  if(animate){
    el.classList.add('switching')
    setTimeout(()=>{
      paintPreview(el,roleExample(key),true)
      el.classList.remove('switching')
    },110)
  }else paintPreview(el,roleExample(key),true)
}
actions.heroPreset=btn=>{
  if(btn.dataset.key&&btn.dataset.key!==heroKey)paintHero(btn.dataset.key,true)
}
function showFeatured(){
  const list=$('#featured-list')
  if(!list.childElementCount){
    for(const key of ['folio','sprout','iris','sunset']){
      const t=catalog.find(item=>item.key===key)
      const card=document.createElement('a')
      card.href='#templates/'+key
      card.className='featured-card'
      card.style.setProperty('--tone',t.color)
      card.innerHTML=`<div class="featured-cover"><div class="featured-page" aria-hidden="true" inert></div></div>
        <div class="featured-label"><i class="tone-dot"></i><strong>${t.role}</strong><span>${t.stage}</span>${icon('right',16)}</div>`
      list.append(card)
      paintPreview($('.featured-page',card),roleExample(key),true)
    }
  }else $$('.featured-page',list).forEach(previewScale)
  paintHero(heroKey)
}
function showSite(templatesPage){
  const fromEditor=!onSite()
  const libraryPage=location.hash==='#resumes'
  closeMenu()
  delete document.body.dataset.drawer
  if(isPreview())togglePreview()
  $('#toast').hidden=true
  document.body.classList.add('site')
  sheets.replaceChildren()
  gallery.hidden=!templatesPage
  resumes.hidden=!libraryPage
  if(!libraryPage)resumeEntries.replaceChildren()
  $('#landing').hidden=!!templatesPage||libraryPage
  $('.resume-edit').hidden=true
  const currentPage=libraryPage?'#resumes':templatesPage?'#templates':'#home'
  for(const link of $$('.home-nav a')){
    if(link.hash===currentPage)link.setAttribute('aria-current','page')
    else link.removeAttribute('aria-current')
  }
  if(libraryPage){
    document.title='纸上见 · 我的简历'
    resumes.scrollTop=0
    showLibrary()
    $('#resumes-title').focus({preventScroll:true})
    return
  }
  if(templatesPage)return openCatalog(templatesPage[1],fromEditor)
  document.title='纸上见 · 在线简历制作'
  $('.home-actions span').textContent=starting?'开始制作简历':'继续编辑'
  $('#landing').scrollTop=0
  showFeatured()
}
function editorRoute(){
  return location.hash==='#editor'||(!location.hash&&location.pathname==='/editor')
}
function route(){
  dialog.close()
  if(editorRoute())return enterEditor()
  showSite(location.hash.match(/^#templates(?:\/(.*))?$/))
  if(location.hash==='#new'){
    history.replaceState(null,'','#home')
    openBuilder()
  }
}
window.addEventListener('hashchange',route)
window.addEventListener('resize',()=>{
  if(!resumes.hidden)$$('.resume-paper',resumeEntries).forEach(previewScale)
  if(onSite()&&!$('#landing').hidden){
    $$('.featured-page').forEach(previewScale)
    if($('#hero-paper'))previewScale($('#hero-paper'))
  }
})
try{
  if(localStorage.getItem('zhishangjian.desk')==='dark')actions.toggleDesk()
}catch{}
route()
