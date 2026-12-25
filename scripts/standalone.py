import base64,hashlib,html,re
from pathlib import Path
root=Path(__file__).resolve().parents[1]
dir=root/'Source'/'Resources'
doc=(dir/'index.html').read_text().replace('<link rel="stylesheet" href="style.css">','<style>'+(dir/'style.css').read_text()+'</style>')
doc=doc.replace('</body></html>','<template id="notices">'+html.escape((dir/'Notices.txt').read_text())+'</template></body></html>')
hashes=[]
for name in re.findall('<script src="(.*?)"></script>',doc):
 text=(dir/name).read_text()
 text=re.sub(r'</script',lambda x:'<\\/script',text,flags=re.I)
 hashes.append("'sha256-"+base64.b64encode(hashlib.sha256(text.encode()).digest()).decode()+"'")
 doc=doc.replace('<script src="'+name+'"></script>','<script>'+text+'</script>')
doc=doc.replace("script-src 'self';","script-src "+' '.join(hashes)+";")
(root/'GlideNotch-Offline.html').write_text(doc)
