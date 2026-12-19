import { $, esc } from './src/dom.js'
import { icon } from './icons.js'
import { sectionFormat, kinds, styleModes, fonts } from './model.js'

function contact(fields) {
  const content=fields.filter(([,text])=>text?.trim()).map(([type,text,key])=>'<span data-target="'+(key||type)+'">'+icon(type)+(key==='site'?printedLink(text):esc(text))+'</span>').join('')
  return content?'<div class="details">'+content+'</div>':''
}
function formattedText(raw){
  const tags={'**':'b','__':'u','~~':'em'}
  const pattern=/(\*\*|__|~~)([^\n]+?)\1/g
  let result='',start=0
  for(const match of raw.matchAll(pattern)){
    const tag=tags[match[1]]
    result+=esc(raw.slice(start,match.index))+'<'+tag+'>'+esc(match[2])+'</'+tag+'>'
    start=match.index+match[0].length
  }
  return result+esc(raw.slice(start))
}
function address(raw){
  const url=(raw||'').trim()
  return /^https?:\/\/[^\s]+$/i.test(url)?url:''
}
function printedLink(raw){
  const url=address(raw)
  return url?'<a href="'+esc(url)+'" target="_blank" rel="noopener noreferrer">'+esc(raw)+'</a>':esc(raw)
}
function identity(p){
  const name=(p.name?'<strong data-target="name">'+esc(p.name)+'</strong>':'')+(p.role?'<b data-target="role">'+esc(p.role)+'</b>':'')
  const lines=contact([['phone',p.phone],['mail',p.email,'email'],['city',p.city]])+
    contact([['user',p.gender,'gender'],['calendar',p.age,'age'],['job',p.years,'years'],['calendar',p.birth,'birth'],['award',p.status,'status']])+
    contact([['link',p.site,'site'],...p.more.map((x,i)=>['note',x.value?(x.key?x.key+'：':'')+x.value:'','more'+i])])
  if(!name&&!lines&&!p.photo)return ''
  return '<div class="ident-text">'+(name?'<div class="nameRow">'+name+'</div>':'')+lines+'</div>'+
    (p.photo?'<img data-target="photo" class="face" alt="个人照片" src="'+esc(p.photo)+'">':'')
}
const hasContent = section=>section.items.some(item=>Object.values(item).some(x=>x?.trim()))
function blocks(doc) {
  const result=[]
  const id=identity(doc.style.picture==='off'?{...doc.person,photo:''}:doc.person)
  if(id)result.push({id:'basic',cls:'identity',html:id})
  let number=0
  for(const section of doc.sections){
    if(section.hidden||!hasContent(section))continue
    const {kind,name,id}=section
    const format=sectionFormat(section)
    result.push({id,cls:'block-title',number:++number,keep:true,breakBefore:section.pageBreak,html:icon(kinds[kind][1])+esc(name||kinds[kind][0])})
    section.items.forEach(({title,sub,from,to,text,link},index)=>{
      const time=[from&&'<span data-target="from">'+esc(from)+'</span>',to&&'<span data-target="to">'+esc(to)+'</span>'].filter(Boolean).join(' – ')
      if(title||sub||time){
        result.push({id,index,cls:'entry entry-'+(section.align||'inline')+(index?' later':''),keep:!!(link?.trim()||text.trim()),
          html:'<strong data-target="title">'+esc(title)+'</strong><span data-target="sub">'+esc(sub)+'</span><time>'+time+'</time>'})
      }
      if(link?.trim())result.push({id,index,cls:'work-link',keep:!!text.trim(),html:'<span data-target="link">'+icon('link',14)+printedLink(link)+'</span>'})
      const lines=text.split('\n').map((line,n)=>({line,n})).filter(row=>row.line.trim())
      if(format==='tags'||format==='columns'){
        // Keep short items together. Long items use ordinary paragraphs for pagination.
        const width=format==='tags'?4:2
        for(let j=0;j<lines.length;){
          const group=[]
          while(group.length<width&&j<lines.length&&lines[j].line.length<=90)group.push(lines[j++])
          if(group.length)result.push({id,index,cls:'groups '+format,html:group.map(({line,n})=>'<span data-target="text" data-line="'+n+'">'+formattedText(line)+'</span>').join('')})
          else{
            const {line,n}=lines[j++]
            result.push({id,index,cls:'desc',line,lineNumber:n})
          }
        }
      }else lines.forEach(({line,n},i)=>result.push({id,index,cls:'desc'+(format==='list'?' bullet':format==='number'?' counted':''),line,lineNumber:n,order:i+1}))
    })
  }
  return result
}

// Measure real text at A4 size, independently of screen zoom. Keep headings with their first row.
function renderSheets(doc, root=$('#sheets')){
  const s=doc.style
  root.replaceChildren()
  root.style.setProperty('--person-size',2.2*s.nameScale/100+'em')
  root.style.setProperty('--heading-size',1.28*s.titleScale/100+'em')
  root.style.setProperty('--photo-width',6*s.photoScale/100+'em')
  for (const [key,value] of Object.entries({accent:s.color,font:fonts[s.font][1],fs:s.size+'px',lh:s.line,gap:s.gap+'px',pad:s.margin+'px'}))
    root.style.setProperty('--'+key,value)
  function newPage(){
    const wrapper=document.createElement('div')
    wrapper.className='page-wrap'
    wrapper.innerHTML='<article class="paper '+s.template+'"><div class="sheet-inner"></div></article>'
    const paper=$('.paper',wrapper)
    for(const key of Object.keys(styleModes))paper.dataset[key]=s[key]
    if(s.titleScale!==100)paper.classList.add('sized-titles')
    if(s.photoScale!==100)paper.classList.add('sized-photo')
    root.append(wrapper)
    return $('.sheet-inner',wrapper)
  }
  let page=newPage()
  const fits=()=>page.scrollHeight<=page.clientHeight+1
  const rows=blocks(doc)
  function piece(row){
    const el=document.createElement('div')
    el.className='piece '+row.cls
    el.dataset.id=row.id
    if(row.number)el.dataset.no=String(row.number).padStart(2,'0')
    if(row.index!=null)el.dataset.index=row.index
    if(row.order)el.dataset.order=row.order
    if(row.line!=null){el.innerHTML=formattedText(row.line);el.dataset.line=row.lineNumber} 
    else el.innerHTML=row.html
    if(root.id==='sheets'&&!document.body.classList.contains('preview')){
      el.tabIndex=0
      el.setAttribute('role','button')
    }
    page.append(el)
    return el
  }
  for(let i=0;i<rows.length;i++){
    if(rows[i].breakBefore&&page.childElementCount)page=newPage()
    const group=[]
    const hasPrevious=!!page.childElementCount
    while(rows[i]?.keep)group.push(piece(rows[i++]))
    if(!rows[i])break
    let row=rows[i], el=piece(row)
    if(fits())continue
    if(hasPrevious && (group.length || row.line==null || el.offsetHeight<page.clientHeight*.28)){
      page=newPage()
      page.append(...group,el)
    }
    if(row.line==null||fits())continue
    // A single paragraph can exceed a page. Split at a Unicode character boundary.
    // Slice rendered text nodes so emphasis is preserved across a page break.
    const full=el.cloneNode(true)
    const chars=Array.from(full.textContent)
    let start=0
    function fragment(a,b){
      const node=full.cloneNode(true)
      let pos=0
      function clip(child){
        if(child.nodeType===3){
          const chunk=Array.from(child.data)
          child.data=chunk.slice(Math.max(0,a-pos),Math.max(0,b-pos)).join('')
          pos+=chunk.length
        }else child.childNodes.forEach(clip)
      }
      clip(node)
      return node.innerHTML
    }
    while(start<chars.length&&!fits()){
      let low=start,high=chars.length
      while(low<high){
        const mid=Math.ceil((low+high)/2)
        el.innerHTML=fragment(start,mid)
        if(fits())low=mid
        else high=mid-1
      }
      if(low===start&&page.firstElementChild===el)break
      if(low===start)el.remove()
      else el.innerHTML=fragment(start,low)
      start=low
      if(start>=chars.length)break
      page=newPage()
      el=piece({...row,line:''})
      el.innerHTML=fragment(start,chars.length)
      if(start)el.classList.add('continuation')
    }
  }
  return root.childElementCount
}

export { renderSheets, blocks, hasContent }
