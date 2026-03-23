/**
 * EFC Financial Model — Uploader a BookStack (ticwiki.efc.com.pe)
 *
 * Uso:
 *   set BOOKSTACK_TOKEN_ID=tu_token_id
 *   set BOOKSTACK_TOKEN_SECRET=tu_token_secret
 *   node upload_wiki.js
 *
 * El token se genera en: https://ticwiki.efc.com.pe/my-account/api-tokens
 */

const https = require('https')
const fs    = require('fs')
const path  = require('path')

// ── Configuración ─────────────────────────────────────────────────────────────
const BASE_URL     = 'https://ticwiki.efc.com.pe'
const TOKEN_ID     = process.env.BOOKSTACK_TOKEN_ID
const TOKEN_SECRET = process.env.BOOKSTACK_TOKEN_SECRET

if (!TOKEN_ID || !TOKEN_SECRET) {
  console.error('\n❌  Faltan variables de entorno:\n')
  console.error('   set BOOKSTACK_TOKEN_ID=tu_token_id')
  console.error('   set BOOKSTACK_TOKEN_SECRET=tu_token_secret\n')
  process.exit(1)
}

const AUTH_HEADER = `Token ${TOKEN_ID}:${TOKEN_SECRET}`

// ── Estructura del contenido ──────────────────────────────────────────────────
// Shelf → Book → Pages

const BOOK_NAME = 'EFC Financial Model'
const BOOK_DESC = 'Plataforma de Análisis Financiero Goldman Sachs PWM — Documentación completa del sistema EFC SAC'

const PAGES = [
  {
    name:        '📐 Arquitectura del Sistema',
    file:        'ARQUITECTURA_DEL_SISTEMA.md',
    description: 'Documento técnico: stack, componentes, base de datos, flujos, seguridad, API y decisiones de arquitectura.',
    tags:        [{ name: 'tipo', value: 'arquitectura' }, { name: 'sistema', value: 'efc-financial-model' }],
  },
  {
    name:        '📘 Manual de Usuario',
    file:        'MANUAL_DE_USUARIO.md',
    description: 'Guía completa para analistas financieros: login, dashboard, carga de datos, 14 modelos y chat IA.',
    tags:        [{ name: 'tipo', value: 'manual' }, { name: 'sistema', value: 'efc-financial-model' }],
  },
  {
    name:        '🛠️ Guía de Despliegue y Operaciones',
    file:        'GUIA_DE_DESPLIEGUE_Y_OPERACIONES.md',
    description: 'Infraestructura Docker, variables de entorno, SSL, monitoreo, backups y procedimientos de emergencia.',
    tags:        [{ name: 'tipo', value: 'devops' }, { name: 'sistema', value: 'efc-financial-model' }],
  },
]

// ── Helper HTTP ───────────────────────────────────────────────────────────────
function apiRequest(method, endpoint, body) {
  return new Promise((resolve, reject) => {
    const url     = new URL(`${BASE_URL}/api/${endpoint}`)
    const payload = body ? JSON.stringify(body) : null

    const options = {
      hostname: url.hostname,
      path:     url.pathname + url.search,
      method,
      headers: {
        'Authorization': AUTH_HEADER,
        'Content-Type':  'application/json',
        ...(payload ? { 'Content-Length': Buffer.byteLength(payload) } : {}),
      },
    }

    const req = https.request(options, (res) => {
      let data = ''
      res.on('data', chunk => data += chunk)
      res.on('end', () => {
        try {
          const parsed = JSON.parse(data)
          if (res.statusCode >= 400) {
            reject(new Error(`HTTP ${res.statusCode}: ${JSON.stringify(parsed)}`))
          } else {
            resolve(parsed)
          }
        } catch {
          reject(new Error(`Parse error (${res.statusCode}): ${data.substring(0, 200)}`))
        }
      })
    })
    req.on('error', reject)
    if (payload) req.write(payload)
    req.end()
  })
}

// ── Markdown → HTML simple ───────────────────────────────────────────────────
function mdToHtml(md) {
  return md
    // Encabezados
    .replace(/^#### (.+)$/gm,  '<h4>$1</h4>')
    .replace(/^### (.+)$/gm,   '<h3>$1</h3>')
    .replace(/^## (.+)$/gm,    '<h2>$1</h2>')
    .replace(/^# (.+)$/gm,     '<h1>$1</h1>')
    // Bold e italic
    .replace(/\*\*\*(.+?)\*\*\*/g, '<strong><em>$1</em></strong>')
    .replace(/\*\*(.+?)\*\*/g,     '<strong>$1</strong>')
    .replace(/\*(.+?)\*/g,         '<em>$1</em>')
    // Code inline
    .replace(/`([^`\n]+)`/g, '<code>$1</code>')
    // Code blocks
    .replace(/```[\w]*\n([\s\S]*?)```/g, '<pre><code>$1</code></pre>')
    // Tablas (conversión básica)
    .replace(/^\|(.+)\|$/gm, (line) => {
      if (line.replace(/\|/g,'').trim().match(/^[-:\s]+$/)) return '__TABLE_SEPARATOR__'
      const cells = line.split('|').filter((_, i, a) => i > 0 && i < a.length - 1)
      return '<tr>' + cells.map(c => `<td>${c.trim()}</td>`).join('') + '</tr>'
    })
    .replace(/((?:<tr>.*<\/tr>\n?)+)/g, (block) => {
      // Primera fila = header, resto = body
      const rows = block.trim().split('\n').filter(r => r && !r.includes('__TABLE_SEPARATOR__'))
      if (rows.length === 0) return block
      const [header, ...body] = rows
      const hRow = header.replace(/<td>/g, '<th>').replace(/<\/td>/g, '</th>')
      return `<table><thead>${hRow}</thead><tbody>${body.join('\n')}</tbody></table>`
    })
    .replace(/__TABLE_SEPARATOR__\n?/g, '')
    // Listas
    .replace(/^- (.+)$/gm,   '<li>$1</li>')
    .replace(/^\d+\. (.+)$/gm,'<li>$1</li>')
    .replace(/(<li>.*<\/li>\n?)+/g, m => `<ul>${m}</ul>`)
    // Blockquotes
    .replace(/^> (.+)$/gm, '<blockquote>$1</blockquote>')
    // HR
    .replace(/^---$/gm, '<hr>')
    // Links
    .replace(/\[([^\]]+)\]\(([^)]+)\)/g, '<a href="$2">$1</a>')
    // Párrafos (líneas normales)
    .replace(/^(?!<[a-z]).+$/gm, p => p.trim() ? `<p>${p}</p>` : '')
    // Limpiar líneas vacías múltiples
    .replace(/\n{3,}/g, '\n\n')
    .trim()
}

// ── Main ──────────────────────────────────────────────────────────────────────
async function main() {
  console.log('\n🚀  EFC Financial Model — Uploader a BookStack')
  console.log('   URL:', BASE_URL)
  console.log('   Token:', TOKEN_ID, '\n')

  // 1. Listar shelves existentes
  console.log('📚  Listando estantes (shelves)...')
  const shelvesResp = await apiRequest('GET', 'shelves?count=50')
  const shelves     = shelvesResp.data || []

  console.log(`   Estantes encontrados: ${shelves.length}`)
  shelves.forEach(s => console.log(`   [${s.id}] ${s.name}`))

  // 2. Determinar shelf destino
  // Buscar por nombre "Proyectos", "Sistemas", "TIC", "Aplicaciones" o similar
  const SHELF_KEYWORDS = ['proyecto', 'sistem', 'aplicacion', 'software', 'tic', 'desarrollo']
  let targetShelf = shelves.find(s =>
    SHELF_KEYWORDS.some(kw => s.name.toLowerCase().includes(kw))
  )

  if (!targetShelf && shelves.length > 0) {
    // Si no hay coincidencia, usar el primero disponible
    targetShelf = shelves[0]
    console.log(`\n⚠️   No se encontró un estante específico. Usando: "${targetShelf.name}"`)
  } else if (targetShelf) {
    console.log(`\n✅  Estante seleccionado: "${targetShelf.name}" (ID: ${targetShelf.id})`)
  } else {
    console.log('\n⚠️   No hay estantes. El libro quedará sin estante asignado.')
  }

  // 3. Verificar si ya existe el libro
  console.log(`\n📖  Buscando libro "${BOOK_NAME}"...`)
  const booksResp = await apiRequest('GET', 'books?count=100')
  const books     = booksResp.data || []
  let book        = books.find(b => b.name === BOOK_NAME)

  if (book) {
    console.log(`   ✅  Libro ya existe (ID: ${book.id}). Se actualizarán las páginas.`)
  } else {
    console.log('   Creando libro...')
    book = await apiRequest('POST', 'books', {
      name:        BOOK_NAME,
      description: BOOK_DESC,
    })
    console.log(`   ✅  Libro creado (ID: ${book.id})`)

    // Asignar al shelf
    if (targetShelf) {
      // BookStack no tiene endpoint directo para asignar un libro a un shelf vía API en v1.
      // Hay que actualizar el shelf con el libro.
      // Obtenemos el shelf actual y agregamos el libro
      const shelfDetail = await apiRequest('GET', `shelves/${targetShelf.id}`)
      const bookIds     = (shelfDetail.books || []).map(b => b.id)
      bookIds.push(book.id)
      await apiRequest('PUT', `shelves/${targetShelf.id}`, {
        name:  targetShelf.name,
        books: bookIds,
      })
      console.log(`   📚  Libro asignado al estante "${targetShelf.name}"`)
    }
  }

  // 4. Obtener páginas existentes del libro
  const bookDetail    = await apiRequest('GET', `books/${book.id}`)
  const existingPages = (bookDetail.contents || []).filter(c => c.type === 'page')

  // 5. Crear o actualizar cada página
  const docsDir = path.dirname(__filename)

  for (const page of PAGES) {
    const mdPath = path.join(docsDir, page.file)
    if (!fs.existsSync(mdPath)) {
      console.log(`\n⚠️   Archivo no encontrado: ${page.file} — saltando.`)
      continue
    }

    const mdContent   = fs.readFileSync(mdPath, 'utf8')
    const htmlContent = mdToHtml(mdContent)

    const existingPage = existingPages.find(p => p.name === page.name)

    if (existingPage) {
      console.log(`\n🔄  Actualizando: "${page.name}"...`)
      await apiRequest('PUT', `pages/${existingPage.id}`, {
        book_id: book.id,
        name:    page.name,
        html:    htmlContent,
        tags:    page.tags,
      })
      console.log(`   ✅  Actualizado (ID: ${existingPage.id})`)
    } else {
      console.log(`\n📄  Creando: "${page.name}"...`)
      const created = await apiRequest('POST', 'pages', {
        book_id: book.id,
        name:    page.name,
        html:    htmlContent,
        tags:    page.tags,
      })
      console.log(`   ✅  Creado (ID: ${created.id})`)
    }
  }

  // 6. Resultado final
  console.log('\n═══════════════════════════════════════════════════')
  console.log('✅  ¡Carga completada exitosamente!')
  console.log(`   📖  Libro: "${BOOK_NAME}"`)
  if (targetShelf) console.log(`   📚  Estante: "${targetShelf.name}"`)
  console.log(`   🌐  Ver en: ${BASE_URL}/books`)
  console.log('═══════════════════════════════════════════════════\n')
}

main().catch(err => {
  console.error('\n❌  Error:', err.message)
  process.exit(1)
})
