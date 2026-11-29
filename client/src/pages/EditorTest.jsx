import { useState } from 'react'
import { useCreateBlockNote } from '@blocknote/react'
import { BlockNoteView } from '@blocknote/mantine'
import '@blocknote/core/fonts/inter.css'
import '@blocknote/mantine/style.css'

function EditorTest() {
  const editor = useCreateBlockNote()
  const [json, setJson] = useState('')
  const [md, setMd] = useState('')
  const dark = document.documentElement.classList.contains('dark')

  async function update() {
    setJson(JSON.stringify(editor.document))
    setMd(await editor.blocksToMarkdownLossy(editor.document))
  }

  return (
    <div className="mx-auto max-w-2xl space-y-4">
      <h2 className="text-xl font-semibold">Uji editor blok</h2>
      <p className="text-sm text-gray-500">Coba: ketik / untuk menu, atau - , 1. , [] , &gt; lalu spasi. Tab untuk menjorok.</p>
      <div className="card p-0">
        <BlockNoteView editor={editor} theme={dark ? 'dark' : 'light'} onChange={update} />
      </div>
      <details className="card text-xs">
        <summary className="cursor-pointer">Hasil tersimpan (JSON) dan Markdown</summary>
        <pre className="mt-2 whitespace-pre-wrap break-all">{json}</pre>
        <pre className="mt-2 whitespace-pre-wrap">{md}</pre>
      </details>
    </div>
  )
}

export default EditorTest