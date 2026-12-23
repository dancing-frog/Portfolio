import ReactMarkdown from 'react-markdown'
import content from './portfolio.md?raw'

const [header, ...sectionBlocks] = content.split(/^## /m)
const heroTitle = header.replace(/^# /, '').trim()

const sections = sectionBlocks.map((block) => {
  const [titleLine, ...bodyLines] = block.split('\n')
  const title = titleLine.trim()
  return {
    id: title.toLowerCase().replace(/\s+/g, '-'),
    title,
    body: bodyLines.join('\n'),
  }
})

function App() {
  return (
    <>
      <nav style={{ textAlign: 'center' }}>
        {sections.map((section) => (
          <a key={section.id} href={`#${section.id}`} style={{ margin: '0 0.5rem' }}>
            {section.title}
          </a>
        ))}
      </nav>

      <header>
        <h1>{heroTitle}</h1>
      </header>

      <main>
        {sections.map((section) => (
          <section key={section.id} id={section.id}>
            <h2>{section.title}</h2>
            <ReactMarkdown>{section.body}</ReactMarkdown>
          </section>
        ))}
      </main>
    </>
  )
}

export default App
