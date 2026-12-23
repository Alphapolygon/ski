import http from 'node:http'
import { readFile } from 'node:fs/promises'
import { extname, resolve, sep } from 'node:path'

const mime = { '.js':'text/javascript', '.html':'text/html', '.webp':'image/webp' }
http.createServer(async (req,res) => {
  const path = new URL(req.url,'http://localhost').pathname.replace(/^\/ski\//,'/')
  const file = resolve('.' + (path === '/' ? '/index.html' : path))
  const type = mime[extname(file)]
  try {
    if (!type || !file.startsWith(process.cwd()+sep)) throw Error()
    const bytes = await readFile(file)
    res.writeHead(200, {'Content-Type': type}).end(bytes)
  } catch { res.writeHead(404).end() }
}).listen(8080,'127.0.0.1',()=>console.log('http://127.0.0.1:8080/ski/'))
