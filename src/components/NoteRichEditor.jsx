import Highlight from '@tiptap/extension-highlight'
import NoteScripture from './NoteScripture'
import NoteScan from './NoteScan'
import { useEditor, useEditorState, EditorContent } from '@tiptap/react'
import { BubbleMenu } from '@tiptap/react/menus'
import StarterKit from '@tiptap/starter-kit'
import Image from '@tiptap/extension-image'
import { Node } from '@tiptap/core'
import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import { uploadEntryPhoto } from '../lib/entryPhotos'
import { plainDocument, safeNoteUrl } from '../lib/noteModel'
import { filterInsertItems, slashQuery } from '../lib/noteInsertMenu'
import { Bold, Italic, Underline, List, ListOrdered, Quote, BookOpen, Link as LinkIcon, Image as ImageIcon, Undo2, Redo2, Plus, ScanText, Heading2, Heading3, X } from 'lucide-react'
const ScriptureQuote=Node.create({name:'scriptureQuote',group:'block',content:'block+',defining:true,
  addAttributes:()=>({reference:{default:'',parseHTML:element=>element.getAttribute('data-reference')||''}}),
  parseHTML:()=>[{tag:'blockquote[data-scripture]',contentElement:element=>element.querySelector('.scripture-content')||element}],
  renderHTML:({node})=>['blockquote',{'data-scripture':'true','data-reference':node.attrs.reference,class:'notes-scripture'},['div',{class:'scripture-content'},0],['cite',{contenteditable:'false'},node.attrs.reference||'Scripture quotation']]
})
const PHONE='(max-width: 760px)'
const HIGHLIGHTS=[['Yellow','#f5e7a3'],['Green','#cde6d2'],['Blue','#cee3f3'],['Pink','#efd2df']]
const ITEM_ICONS={verses:BookOpen,scan:ScanText,image:ImageIcon,heading:Heading2,subheading:Heading3,bullets:List,numbers:ListOrdered,quote:Quote,callout:BookOpen}
// Keep the editor's selection when a toolbar button is pressed.
const keepFocus=event=>event.preventDefault()

function usePhone(){
  const [phone,setPhone]=useState(()=>window.matchMedia(PHONE).matches)
  useEffect(()=>{const media=window.matchMedia(PHONE),listen=()=>setPhone(media.matches);media.addEventListener('change',listen);return()=>media.removeEventListener('change',listen)},[])
  return phone
}

// Distance from the bottom of the layout to the top of the on-screen keyboard.
function useKeyboardInset(enabled){
  const [inset,setInset]=useState(0)
  useEffect(()=>{
    const vv=window.visualViewport;if(!enabled||!vv)return
    const update=()=>setInset(Math.max(0,window.innerHeight-vv.height-vv.offsetTop))
    update();vv.addEventListener('resize',update);vv.addEventListener('scroll',update)
    return()=>{vv.removeEventListener('resize',update);vv.removeEventListener('scroll',update)}
  },[enabled])
  return inset
}

export default function NoteRichEditor({note,onChange,userId,books,currentPassage}) {
  const upload=useRef(null),scripture=useRef(null),scan=useRef(null)
  const [error,setError]=useState(''),[tool,setTool]=useState(null),[value,setValue]=useState('')
  // The insert menu: opened by typing "/" (from/to cover the typed command) or by + Insert.
  const [menu,setMenu]=useState(null),[pick,setPick]=useState(0)
  const [focused,setFocused]=useState(false)
  const phone=usePhone(),inset=useKeyboardInset(phone&&focused)
  const dismissed=useRef(null),handlers=useRef({})
  const editor=useEditor({
    extensions:[StarterKit.configure({heading:{levels:[2,3]},link:{openOnClick:false}}),Image,ScriptureQuote,Highlight.configure({multicolor:true})],
    content:note.rich_doc || plainDocument(note.body),
    editorProps:{attributes:{'aria-label':'Note content',role:'textbox','aria-multiline':'true'},handleKeyDown:(_view,event)=>handlers.current.key?.(event)||false},
    onUpdate:({editor})=>onChange({rich_doc:editor.getJSON(),body:editor.getText()}),
    onTransaction:({editor,transaction})=>handlers.current.transaction?.(editor,transaction),
    onFocus:()=>{clearTimeout(handlers.current.blurTimer);setFocused(true)},
    onBlur:()=>{handlers.current.blurTimer=setTimeout(()=>setFocused(false),150)},
  })
  const active=useEditorState({editor,selector:({editor:e})=>e?{style:e.isActive('heading',{level:2})?'2':e.isActive('heading',{level:3})?'3':'paragraph',...Object.fromEntries(['bold','italic','underline','bulletList','orderedList','blockquote','scriptureQuote','link'].map(k=>[k,e.isActive(k)])),undo:e.can().undo(),redo:e.can().redo()}:null})
  const items=menu?filterInsertItems(menu.query):[]

  // Handlers the editor calls; refreshed after each render so they see current state.
  useLayoutEffect(()=>{
    // Watch the text before the cursor for a "/command".
    handlers.current.transaction=(ed,transaction)=>{
      if(menu&&menu.from==null){if(transaction.docChanged)setMenu(null);return}
      const {$from,empty}=ed.state.selection
      const query=empty&&ed.isFocused?slashQuery($from.parent.textBetween(0,$from.parentOffset,undefined,'\ufffc')):null
      if(query===null){if(menu)setMenu(null);return}
      const from=$from.pos-query.length-1
      if(dismissed.current===from)return
      if(menu?.from!==from||menu.query!==query){setMenu({query,from,...caretBox(ed)});setPick(0)}
    }
    handlers.current.key=event=>{
      if(!menu)return false
      if(event.key==='ArrowDown'||event.key==='ArrowUp'){event.preventDefault();const n=items.length||1;setPick(i=>(i+(event.key==='ArrowDown'?1:n-1))%n);return true}
      if((event.key==='Enter'||event.key==='Tab')&&items.length){event.preventDefault();choose(items[Math.min(pick,items.length-1)]);return true}
      if(event.key==='Escape'){event.preventDefault();closeMenu();return true}
      return false
    }
  })
  function caretBox(ed){const c=ed.view.coordsAtPos(ed.state.selection.from);return {left:Math.min(c.left,window.innerWidth-280),top:c.bottom+6}}
  function closeMenu(){if(menu?.from!=null)dismissed.current=menu.from;setMenu(null)}
  function openMenu(){if(!editor)return;editor.commands.focus();dismissed.current=null;setPick(0);setMenu({query:'',from:null,...(phone?{}:caretBox(editor))})}
  function choose(item){
    if(!editor)return
    const chain=editor.chain().focus()
    if(menu?.from!=null)chain.deleteRange({from:menu.from,to:editor.state.selection.from})
    chain.run();setMenu(null);dismissed.current=null
    const run=editor.chain().focus()
    if(item.id==='verses')scripture.current?.start()
    else if(item.id==='scan')scan.current?.open()
    else if(item.id==='image')upload.current?.click()
    else if(item.id==='heading')run.setHeading({level:2}).run()
    else if(item.id==='subheading')run.setHeading({level:3}).run()
    else if(item.id==='bullets')run.toggleBulletList().run()
    else if(item.id==='numbers')run.toggleOrderedList().run()
    else if(item.id==='quote')run.toggleBlockquote().run()
    else if(item.id==='callout'){setTool('scripture');setValue(editor.getAttributes('scriptureQuote').reference||note.ref||'')}
  }
  function openLink(){setTool('link');setValue(editor.getAttributes('link').href||'')}

  if(!editor)return <p>Loading editor…</p>
  const icons={Bold,Italic,Underline,Bullets:List,'Numbered list':ListOrdered,Quote,Link:LinkIcon,Undo:Undo2,Redo:Redo2}
  const keys={Bold:'bold',Italic:'italic',Underline:'underline',Bullets:'bulletList','Numbered list':'orderedList',Quote:'blockquote',Link:'link'}
  const commands={Bold:()=>editor.chain().focus().toggleBold().run(),Italic:()=>editor.chain().focus().toggleItalic().run(),Underline:()=>editor.chain().focus().toggleUnderline().run(),Bullets:()=>editor.chain().focus().toggleBulletList().run(),'Numbered list':()=>editor.chain().focus().toggleOrderedList().run(),Quote:()=>editor.chain().focus().toggleBlockquote().run(),Link:openLink,Undo:()=>editor.chain().focus().undo().run(),Redo:()=>editor.chain().focus().redo().run()}
  const action=label=>{const Icon=icons[label];return <button type="button" key={label} title={label} aria-label={label} aria-pressed={keys[label]?!!active?.[keys[label]]:undefined} disabled={label==='Undo'?!active?.undo:label==='Redo'?!active?.redo:false} onMouseDown={keepFocus} onClick={commands[label]}><Icon size={17} aria-hidden="true"/></button>}
  const insertButton=<button type="button" className="notes-insert-button" aria-haspopup="listbox" aria-expanded={!!menu} onMouseDown={keepFocus} onClick={()=>menu?setMenu(null):openMenu()}><Plus size={17} aria-hidden="true"/><span>Insert</span></button>
  const calloutRemove=active?.scriptureQuote&&<button type="button" title="Remove Scripture callout" aria-label="Remove Scripture callout" onMouseDown={keepFocus} onClick={()=>editor.chain().focus().lift('scriptureQuote').run()}><X size={17} aria-hidden="true"/></button>

  return <><NoteScripture editor={editor} note={note} onChange={onChange} currentPassage={currentPassage} controlRef={scripture}/>
    {!phone&&<div className="notes-toolbar" role="group" aria-label="Formatting">
      <select aria-label="Paragraph style" value={active?.style||'paragraph'} onChange={e=>e.target.value==='paragraph'?editor.chain().focus().setParagraph().run():editor.chain().focus().setHeading({level:Number(e.target.value)}).run()}><option value="paragraph">Paragraph</option><option value="2">Heading</option><option value="3">Subheading</option></select>
      {insertButton}{calloutRemove}<span className="notes-toolbar-hint">Select text to format it, or type / to insert</span>{action('Undo')}{action('Redo')}
    </div>}
    <NoteScan editor={editor} userId={userId} note={note} onChange={onChange} books={books} controlRef={scan}/>
    <input ref={upload} hidden type="file" accept="image/*" onChange={async e=>{const file=e.target.files?.[0];if(!file)return;setError('Uploading image…');try{const src=await uploadEntryPhoto(userId,file);if(!editor.isDestroyed)editor.chain().focus().setImage({src,alt:file.name}).run();setError('')}catch(err){setError(err.message)}finally{e.target.value=''}}}/>
    {tool&&<form className="notes-inline-tool" onSubmit={e=>{e.preventDefault();if(tool==='scripture'){if(editor.isActive('scriptureQuote'))editor.chain().focus().updateAttributes('scriptureQuote',{reference:value}).run();else editor.chain().focus().wrapIn('scriptureQuote',{reference:value}).run()}else{if(!value)editor.chain().focus().unsetLink().run();else if(safeNoteUrl(value)||(value.startsWith('/')&&!value.startsWith('//')))editor.chain().focus().setLink({href:value}).run();else{setError('Use a valid web address or BSD path.');return}}setTool(null);setError('')}} onKeyDown={e=>{if(e.key==='Escape'){setTool(null);editor.commands.focus()}}}><label>{tool==='scripture'?'Quotation reference and translation':'Web address or BSD link'}<input autoFocus value={value} onChange={e=>setValue(e.target.value)} placeholder={tool==='scripture'?'John 1:1 · BSB':'https://… or /notebook/…'}/></label><button type="submit">Apply</button><button type="button" onClick={()=>{setTool(null);editor.commands.focus()}}>Cancel</button></form>}
    {error&&<p role="status">{error}</p>}
    <BubbleMenu editor={editor} className="notes-bubble" shouldShow={({editor:e,state})=>!phone&&!state.selection.empty&&e.isEditable&&!e.isActive('image')}>
      <div role="group" aria-label="Format selection">{action('Bold')}{action('Italic')}{action('Underline')}{action('Link')}{action('Quote')}{action('Bullets')}
        <span className="note-highlight" role="group" aria-label="Highlight text">{HIGHLIGHTS.map(([name,color])=><button key={color} type="button" title={`Highlight ${name.toLowerCase()}`} aria-label={`Highlight ${name.toLowerCase()}`} style={{background:color}} onMouseDown={keepFocus} onClick={()=>editor.chain().focus().setHighlight({color}).run()}/>)}<button type="button" title="Remove highlight" aria-label="Remove highlight" onMouseDown={keepFocus} onClick={()=>editor.chain().focus().unsetHighlight().run()}><X size={14} aria-hidden="true"/></button></span>
      </div>
    </BubbleMenu>
    <EditorContent editor={editor}/>
    {menu&&<div className={`notes-insert-menu${phone?' is-phone':''}`} style={phone?{bottom:inset+56}:{left:menu.left,top:menu.top}}>
      <ul role="listbox" aria-label="Insert">{items.map((item,i)=>{const Icon=ITEM_ICONS[item.id];return <li key={item.id} role="option" aria-selected={i===pick} className={i===pick?'is-active':''} onMouseDown={keepFocus} onMouseEnter={()=>setPick(i)} onClick={()=>choose(item)}><Icon size={17} aria-hidden="true"/><span><strong>{item.label}</strong><small>{item.hint}</small></span></li>})}
        {!items.length&&<li className="notes-insert-empty">No match. Press Esc to keep typing.</li>}</ul>
    </div>}
    {phone&&(focused||menu)&&<div className="notes-keyboard-bar" role="group" aria-label="Formatting" style={{bottom:inset}}>{action('Bold')}{action('Italic')}{action('Bullets')}{action('Quote')}{action('Link')}{calloutRemove}{action('Undo')}{insertButton}</div>}
  </>
}
