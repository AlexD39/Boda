"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { ArrowDown, ArrowLeft, ArrowUp, Check, Copy, Download, ExternalLink, Image as ImageIcon, LoaderCircle, LockKeyhole, Pencil, Plus, Save, Sparkles, Trash2, Upload, X } from "lucide-react";
import { downloadInvitationPdf } from "../lib/invitation-pdf";
import { defaultInvitationConfig, normalizeInvitationConfig, type GalleryImage, type InvitationConfig } from "../lib/invitation-config";
import GalleryCarousel from "./gallery-carousel";

type Rsvp = { id:number; guestName:string; attendance:string; guests:number; message:string; createdAt:string };

async function optimizeGalleryImage(file: File) {
  const supportedTypes = ["image/jpeg", "image/png", "image/webp", "image/avif"];
  if (supportedTypes.includes(file.type) && file.size <= 3.5 * 1024 * 1024) return file;

  const bitmap = await createImageBitmap(file);
  const maxSide = 2000;
  const scale = Math.min(1, maxSide / Math.max(bitmap.width, bitmap.height));
  const canvas = document.createElement("canvas");
  canvas.width = Math.max(1, Math.round(bitmap.width * scale));
  canvas.height = Math.max(1, Math.round(bitmap.height * scale));
  const context = canvas.getContext("2d");
  if (!context) throw new Error("No fue posible preparar la fotografía");
  context.fillStyle = "#fff";
  context.fillRect(0, 0, canvas.width, canvas.height);
  context.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
  bitmap.close();

  const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, "image/jpeg", 0.84));
  if (!blob) throw new Error("No fue posible optimizar la fotografía");
  return new File([blob], `${file.name.replace(/\.[^.]+$/, "") || "foto"}.jpg`, { type: "image/jpeg" });
}

export default function AdminDashboard() {
  const [pin,setPin]=useState(""); const [unlocked,setUnlocked]=useState(false); const [notice,setNotice]=useState("");
  const [config,setConfig]=useState<InvitationConfig>(defaultInvitationConfig); const [responses,setResponses]=useState<Rsvp[]>([]);
  const [guest,setGuest]=useState("Familia Ramírez"); const [seats,setSeats]=useState(2); const [code,setCode]=useState("familia-ramirez"); const [pdfLoading,setPdfLoading]=useState(false);
  const [galleryOpen,setGalleryOpen]=useState(false);
  const [uploadingPhotos,setUploadingPhotos]=useState(false);
  const galleryFileInput=useRef<HTMLInputElement>(null);

  useEffect(()=>{if(!galleryOpen)return;const previous=document.body.style.overflow;document.body.style.overflow="hidden";const close=(event:KeyboardEvent)=>{if(event.key==="Escape")setGalleryOpen(false);};window.addEventListener("keydown",close);return()=>{document.body.style.overflow=previous;window.removeEventListener("keydown",close);};},[galleryOpen]);

  function invitationUrl(){ const url=new URL(window.location.origin); url.searchParams.set("invitado",guest.trim()); url.searchParams.set("pases",String(Math.max(1,seats))); url.searchParams.set("codigo",code.trim()); return url.toString(); }
  async function unlock(){ setNotice("Comprobando…"); const [configResponse,rsvpResponse]=await Promise.all([fetch("/api/config"),fetch("/api/rsvp",{headers:{"x-admin-pin":pin}})]); if(!rsvpResponse.ok){setNotice("NIP incorrecto");return;} const configData=await configResponse.json() as {config?:Partial<InvitationConfig>}; const rsvpData=await rsvpResponse.json() as {rsvps?:Rsvp[]}; setConfig(normalizeInvitationConfig(configData.config)); setResponses(rsvpData.rsvps||[]); setUnlocked(true); setNotice(""); }
  async function save(){ setNotice("Guardando cambios…"); const response=await fetch("/api/config",{method:"POST",headers:{"content-type":"application/json","x-admin-pin":pin},body:JSON.stringify(config)}); const data=await response.json() as {config?:InvitationConfig;error?:string}; if(!response.ok){setNotice(data.error||"No fue posible guardar");return false;} if(data.config)setConfig(normalizeInvitationConfig(data.config));setNotice("Cambios guardados");setTimeout(()=>setNotice(""),2200);return true; }
  async function copyLink(){ await navigator.clipboard.writeText(invitationUrl());setNotice("Enlace copiado");setTimeout(()=>setNotice(""),1800); }
  async function makePdf(){ setPdfLoading(true);setNotice("Diseñando PDF…");try{await downloadInvitationPdf(config,guest,Math.max(1,seats),invitationUrl());setNotice("PDF descargado");}catch{setNotice("No fue posible crear el PDF");}finally{setPdfLoading(false);setTimeout(()=>setNotice(""),2200);} }
  function updateImage(index:number,field:keyof GalleryImage,value:string){setConfig(current=>({...current,galleryImages:current.galleryImages.map((image,i)=>i===index?{...image,[field]:value}:image)}));}
  function addImage(){if(config.galleryImages.length>=10){setNotice("Puedes agregar hasta 10 fotos");return;}setConfig(current=>({...current,galleryImages:[...current.galleryImages,{url:"",caption:"",fit:"contain",position:"center"}]}));}
  function removeImage(index:number){if(config.galleryImages.length===1){setNotice("La galería necesita al menos una foto");return;}setConfig(current=>({...current,galleryImages:current.galleryImages.filter((_,i)=>i!==index)}));}
  function moveImage(index:number,direction:-1|1){const target=index+direction;if(target<0||target>=config.galleryImages.length)return;setConfig(current=>{const galleryImages=[...current.galleryImages];[galleryImages[index],galleryImages[target]]=[galleryImages[target],galleryImages[index]];return{...current,galleryImages};});}
  async function sendGalleryImage(file:File){const optimized=await optimizeGalleryImage(file);const formData=new FormData();formData.set("file",optimized);const response=await fetch("/api/gallery",{method:"POST",headers:{"x-admin-pin":pin},body:formData});const data=await response.json() as {url?:string;error?:string};if(!response.ok||!data.url)throw new Error(data.error||"No fue posible subir la foto");return data.url;}
  async function uploadGalleryPhotos(files:FileList|null){if(!files?.length)return;const available=Math.max(0,10-config.galleryImages.length);const selected=Array.from(files).slice(0,available);if(!selected.length){setNotice("La galería admite hasta 10 fotos");return;}setUploadingPhotos(true);try{const uploaded:GalleryImage[]=[];for(let index=0;index<selected.length;index++){setNotice(`Subiendo foto ${index+1} de ${selected.length}…`);uploaded.push({url:await sendGalleryImage(selected[index]),caption:"",fit:"contain",position:"center"});}setConfig(current=>({...current,galleryImages:[...current.galleryImages,...uploaded]}));setNotice(`${uploaded.length===1?"Foto subida":"Fotos subidas"}. Guarda la galería para publicar.`);}catch(error){setNotice(error instanceof Error?error.message:"No fue posible subir las fotos");}finally{setUploadingPhotos(false);if(galleryFileInput.current)galleryFileInput.current.value="";}}
  async function replaceGalleryPhoto(index:number,file:File|undefined){if(!file)return;setUploadingPhotos(true);setNotice("Reemplazando fotografía…");try{updateImage(index,"url",await sendGalleryImage(file));setNotice("Foto reemplazada. Guarda la galería para publicar.");}catch(error){setNotice(error instanceof Error?error.message:"No fue posible reemplazar la foto");}finally{setUploadingPhotos(false);}}

  if(!unlocked)return <main className="admin-page"><section className="admin-login"><LockKeyhole/><p className="eyebrow">ACCESO PRIVADO</p><h1>Panel de los novios</h1><p>Este espacio no aparece en la invitación pública. Ingresa el NIP para continuar.</p><input type="password" inputMode="numeric" value={pin} onChange={e=>setPin(e.target.value)} onKeyDown={e=>e.key==="Enter"&&unlock()} placeholder="NIP" autoFocus/><button onClick={unlock}>ENTRAR</button>{notice&&<small>{notice}</small>}<Link href="/"><ArrowLeft size={15}/> Volver a la invitación</Link></section></main>;

  return <main className="admin-page">
    <header className="admin-header"><div><p className="eyebrow">ÁREA PRIVADA</p><h1>{config.partner1} & {config.partner2}</h1></div><a href="/" target="_blank"><ExternalLink size={16}/> Ver invitación</a></header>
    <div className="admin-layout">
      <div className="admin-main-column">
        <section className="admin-card editor"><div className="card-title"><Sparkles/><div><span>CONTENIDO</span><h2>Editar invitación</h2></div></div><div className="editor-grid">
          <label>Nombre 1<input value={config.partner1} onChange={e=>setConfig({...config,partner1:e.target.value})}/></label><label>Nombre 2<input value={config.partner2} onChange={e=>setConfig({...config,partner2:e.target.value})}/></label>
          <label>Fecha y hora<input type="datetime-local" value={config.date.slice(0,16)} onChange={e=>setConfig({...config,date:e.target.value})}/></label><label>Lugar<input value={config.venue} onChange={e=>setConfig({...config,venue:e.target.value})}/></label>
          <label className="wide">Dirección<input value={config.address} onChange={e=>setConfig({...config,address:e.target.value})}/></label>
          <label className="wide">Página oficial del lugar<input type="url" value={config.venueWebsiteUrl} onChange={e=>setConfig({...config,venueWebsiteUrl:e.target.value})} placeholder="https://sitio-oficial.com"/><small>Al tocar el nombre del lugar, los invitados abrirán esta página.</small></label>
          <label className="wide">Enlace de Google Maps<input type="url" value={config.mapsUrl} onChange={e=>setConfig({...config,mapsUrl:e.target.value})} placeholder="https://maps.app.goo.gl/…"/><small>Si lo dejas vacío, se buscará automáticamente usando el lugar y la dirección.</small></label>
          <label className="wide">Historia<textarea rows={4} value={config.story} onChange={e=>setConfig({...config,story:e.target.value})}/></label>
          <label className="wide">Vestimenta<input value={config.dressCode} onChange={e=>setConfig({...config,dressCode:e.target.value})}/></label><label>WhatsApp<input value={config.whatsapp} onChange={e=>setConfig({...config,whatsapp:e.target.value})}/></label>
          <label className="wide">Música de fondo<input value={config.audioUrl} onChange={e=>setConfig({...config,audioUrl:e.target.value})} placeholder="Enlace de YouTube o archivo MP3"/><small>Para música de fondo usa YouTube o un enlace directo .mp3/.ogg. Spotify no permite reproducción oculta: con ese enlace se abrirá Spotify.</small></label>
          <label className="wide">Título de regalos<input value={config.giftTitle} onChange={e=>setConfig({...config,giftTitle:e.target.value})}/></label><label className="wide">Mensaje y cuenta para regalos<textarea rows={5} value={config.giftText} onChange={e=>setConfig({...config,giftText:e.target.value})}/><small>Separa la cuenta bancaria del mensaje con una línea en blanco. La invitación la mostrará automáticamente en una tarjeta destacada.</small></label>
        </div></section>
        <section className="admin-card gallery-editor"><div className="card-title"><ImageIcon/><div><span>GALERÍA</span><h2>Vista previa del carrusel</h2></div></div><p className="admin-help">Así se verá la galería en la invitación. La vista cambia automáticamente y también puedes usar las flechas.</p><GalleryCarousel images={config.galleryImages} compact/><button type="button" className="manage-gallery" onClick={()=>setGalleryOpen(true)}><Pencil size={16}/> EDITAR TODAS LAS FOTOS <span>{config.galleryImages.length}</span></button></section>
        <button className="save-btn sticky-save" onClick={save}><Save size={16}/> GUARDAR TODOS LOS CAMBIOS</button>
      </div>
      <aside className="admin-side"><section className="admin-card invitation-maker"><p className="eyebrow">INVITACIÓN INDIVIDUAL</p><h2>Personalizar y enviar</h2><label>Invitado o familia<input value={guest} onChange={e=>setGuest(e.target.value)}/></label><div className="maker-row"><label>Número de pases<input type="number" inputMode="numeric" min="1" value={seats} onChange={e=>setSeats(Math.max(1,Number(e.target.value)||1))}/></label><label>Código<input value={code} onChange={e=>setCode(e.target.value)}/></label></div><div className="pdf-envelope"><div className="pdf-card"><small>PARA</small><strong>{guest}</strong><span>{seats} {seats===1?"PASE":"PASES"}</span></div><div className="envelope-flap"/><div className="wax-seal">{config.partner1.charAt(0)}&{config.partner2.charAt(0)}</div></div><button onClick={copyLink}><Copy size={16}/> COPIAR ENLACE</button><button className="secondary" onClick={makePdf} disabled={pdfLoading}><Download size={16}/> {pdfLoading?"CREANDO…":"DESCARGAR PDF"}</button></section>
        <section className="admin-card responses"><h3>Confirmaciones <span>{responses.length}</span></h3>{responses.length===0?<p>Aún no hay respuestas.</p>:responses.map(r=><div className="response-row" key={r.id}><span className={r.attendance}>{r.attendance==="yes"?"Sí":"No"}</span><strong>{r.guestName}</strong><small>{r.guests} asistente(s){r.message?` · ${r.message}`:""}</small></div>)}</section>
      </aside>
    </div>
    {galleryOpen&&<div className="gallery-modal-backdrop" onMouseDown={event=>{if(event.target===event.currentTarget)setGalleryOpen(false);}}><section className="gallery-modal" role="dialog" aria-modal="true" aria-labelledby="gallery-modal-title"><header><div><p className="eyebrow">GALERÍA</p><h2 id="gallery-modal-title">Editar fotografías</h2><p>Sube fotografías desde tu dispositivo o pega una URL pública. Decide para cada foto si quieres mostrarla completa o recortarla.</p></div><button type="button" onClick={()=>setGalleryOpen(false)} aria-label="Cerrar"><X/></button></header><div className="gallery-editor-list">{config.galleryImages.map((image,index)=><article key={index}><div className="gallery-thumb">{image.url?<img src={image.url} alt={image.caption||`Foto ${index+1}`} style={{objectFit:image.fit==="cover"?"cover":"contain",objectPosition:image.position||"center"}}/>:<ImageIcon/>}<span>{index+1}</span></div><div><label>URL de la foto<input value={image.url} onChange={e=>updateImage(index,"url",e.target.value)} placeholder="https://…"/></label><label>Texto de la foto<input value={image.caption} onChange={e=>updateImage(index,"caption",e.target.value)} placeholder="Un momento inolvidable"/></label><div className="photo-display-options"><label>Cómo mostrarla<select value={image.fit||"contain"} onChange={e=>updateImage(index,"fit",e.target.value)}><option value="contain">Completa, sin recortar</option><option value="cover">Recortar para llenar</option></select></label><label>Enfoque del recorte<select value={image.position||"center"} disabled={image.fit!=="cover"} onChange={e=>updateImage(index,"position",e.target.value)}><option value="center">Centro</option><option value="top">Arriba</option><option value="bottom">Abajo</option><option value="left">Izquierda</option><option value="right">Derecha</option></select></label></div><small className="photo-fit-help">{image.fit==="cover"?"Elige dónde está la parte importante de la fotografía.":"Se mostrará toda la fotografía con un fondo suave."}</small><label className="replace-photo"><Upload size={14}/> REEMPLAZAR DESDE DISPOSITIVO<input type="file" accept="image/*" disabled={uploadingPhotos} onChange={e=>void replaceGalleryPhoto(index,e.target.files?.[0])}/></label></div><div className="photo-actions"><button type="button" onClick={()=>moveImage(index,-1)} disabled={index===0||uploadingPhotos} aria-label="Mover foto hacia arriba"><ArrowUp size={16}/></button><button type="button" onClick={()=>moveImage(index,1)} disabled={index===config.galleryImages.length-1||uploadingPhotos} aria-label="Mover foto hacia abajo"><ArrowDown size={16}/></button><button type="button" className="delete" onClick={()=>removeImage(index)} disabled={uploadingPhotos} aria-label="Eliminar foto"><Trash2 size={16}/></button></div></article>)}</div><footer><div className="gallery-add-actions"><input ref={galleryFileInput} className="visually-hidden" type="file" accept="image/*" multiple onChange={e=>void uploadGalleryPhotos(e.target.files)}/><button type="button" className="upload-photos" onClick={()=>galleryFileInput.current?.click()} disabled={uploadingPhotos||config.galleryImages.length>=10}>{uploadingPhotos?<LoaderCircle className="spin" size={16}/>:<Upload size={16}/>} {uploadingPhotos?"SUBIENDO…":"SUBIR FOTOS"}</button><button type="button" className="add-photo" onClick={addImage} disabled={uploadingPhotos}><Plus size={16}/> AGREGAR POR URL</button></div><button type="button" className="save-btn" disabled={uploadingPhotos} onClick={async()=>{if(await save())setGalleryOpen(false);}}><Save size={16}/> GUARDAR GALERÍA</button></footer></section></div>}
    {notice&&<div className="admin-toast"><Check size={15}/>{notice}</div>}
  </main>;
}
