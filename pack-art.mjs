// Only JSON literals are packed. No executable code is decoded at runtime.
// One token is a literal (0..254), or 255 followed by distance LE16 and length.
function pack(src) {
  const bytes=Buffer.from(src), output=[], last=new Map();
  for(let i=0;i<bytes.length;){
    let len=0,dist=0;
    if(i+4<=bytes.length){
      const word=bytes.readUInt32LE(i), at=last.get(word);
      if(at!==undefined && i-at<=65535){
        dist=i-at;
        while(len<255 && i+len<bytes.length && bytes[at+len]===bytes[i+len])len++;
      }
    }
    if(len>=5)output.push(255,dist&255,dist>>8,len);
    else {output.push(bytes[i]);len=1;}
    for(let j=i;j<i+len&&j+4<=bytes.length;j++)last.set(bytes.readUInt32LE(j),j);
    i+=len;
  }
  return Buffer.from(output).toString("base64");
}
export function unpackArt(encoded,size) {
  const input=atob(encoded), bytes=new Uint8Array(size);
  let p=0;
  for(let i=0;i<input.length;){
    const token=input.charCodeAt(i++);
    if(token!==255){bytes[p++]=token;continue;}
    const back=input.charCodeAt(i++)+(input.charCodeAt(i++)<<8);
    const n=input.charCodeAt(i++);
    if(!back||back>p||p+n>size)throw Error("Invalid sprite reference");
    for(let j=0;j<n;j++){bytes[p]=bytes[p-back];p++;}
  }
  if(p!==size)throw Error("Invalid sprite table size");
  return JSON.parse(new TextDecoder().decode(bytes));
}
export function packArtModule(src) {
  return src.replace(/^(export const \w+\s*=\s*)(\{[^\n]+\});$/gm,(line,start,json)=>{
    if(json.length<1024)return line;
    const size=Buffer.byteLength(json),code=pack(json);
    if(code.length>=size)return line;
    if(JSON.stringify(unpackArt(code,size))!==JSON.stringify(JSON.parse(json)))throw Error("Sprite mismatch");
    return start+'unpackArt("'+code+'",'+size+');';
  });
}
