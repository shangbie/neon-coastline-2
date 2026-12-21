const http = require('http');
const fs = require('fs');
const path = require('path');
const port = process.env.PORT || 3000;
const file = path.join(__dirname, 'public', 'index.html');
http.createServer((req, res) => {
  fs.readFile(file, (err, data) => {
    if (err) { res.writeHead(500); res.end('error'); }
    else { res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' }); res.end(data); }
  });
}).listen(port, () => console.log('Neon Coastline 2 listening on ' + port));
