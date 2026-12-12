import { Fragment } from 'react'

// Format sebaris: **tebal**, *miring*, `kode`
function inline(text) {
  return text.split(/(\*\*[^*]+\*\*|`[^`]+`|\*[^*]+\*)/g).map((p, i) => {
    if (/^\*\*[^*]+\*\*$/.test(p)) return <strong key={i}>{p.slice(2, -2)}</strong>
    if (/^`[^`]+`$/.test(p)) return <code key={i} className="rounded bg-peach/30 px-1 text-[0.9em]">{p.slice(1, -1)}</code>
    if (/^\*[^*]+\*$/.test(p)) return <em key={i}>{p.slice(1, -1)}</em>
    return <Fragment key={i}>{p}</Fragment>
  })
}

export default function Markdown({ text }) {
  const out = []
  let list = null

  const flush = () => {
    if (!list) return
    const Tag = list.type === 'ol' ? 'ol' : 'ul'
    out.push(
      <Tag key={`l${out.length}`} className={`ml-6 space-y-1 ${list.type === 'ol' ? 'list-decimal' : 'list-disc'}`}>
        {list.items}
      </Tag>
    )
    list = null
  }

  const addItem = (type, content, key) => {
    if (!list || list.type !== type) {
      flush()
      list = { type, items: [] }
    }
    list.items.push(<li key={key}>{inline(content)}</li>)
  }

  ;(text || '').split('\n').forEach((raw, i) => {
    const line = raw.trimEnd()
    let m

    if ((m = line.match(/^- \[( |x|X)\] (.*)$/))) {
      flush()
      const done = m[1] !== ' '
      out.push(
        <label key={i} className="flex items-start gap-2">
          <input type="checkbox" checked={done} readOnly className="mt-1 h-4 w-4 accent-brown" />
          <span className={done ? 'line-through opacity-60' : ''}>{inline(m[2])}</span>
        </label>
      )
    } else if ((m = line.match(/^- (.*)$/))) {
      addItem('ul', m[1], i)
    } else if ((m = line.match(/^\d+\. (.*)$/))) {
      addItem('ol', m[1], i)
    } else {
      flush()
      if ((m = line.match(/^### (.*)$/))) out.push(<h3 key={i} className="pt-2 font-semibold">{inline(m[1])}</h3>)
      else if ((m = line.match(/^## (.*)$/))) out.push(<h2 key={i} className="pt-3 font-serif text-xl font-bold text-brown">{inline(m[1])}</h2>)
      else if ((m = line.match(/^# (.*)$/))) out.push(<h1 key={i} className="pt-3 font-serif text-2xl font-bold text-brown">{inline(m[1])}</h1>)
      else if (/^---+$/.test(line)) out.push(<hr key={i} className="my-3 border-peach" />)
      else if ((m = line.match(/^> (.*)$/))) out.push(<blockquote key={i} className="border-l-4 border-peach pl-3 italic text-gray-600">{inline(m[1])}</blockquote>)
      else if (line === '') out.push(<div key={i} className="h-2" />)
      else out.push(<p key={i}>{inline(line)}</p>)
    }
  })
  flush()

  return <div className="text-sm leading-relaxed text-ink">{out}</div>
}