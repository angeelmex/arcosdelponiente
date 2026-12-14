/* Arcos del Poniente — permiso obligatorio en el menú 13DIC26 — revisión silenciosa con acciones protegidas.
 * No modifica QR, NIP, chat, perfil ni Service Worker.
 * Reutiliza notificacionesRegistrar y el mismo deviceId del perfil.
 */
(function () {
  'use strict';
  const BACKEND = 'https://script.google.com/macros/s/AKfycbz_3pO_96W-JNPCzXC7uPehAf9UbgUb1QiQsd9s5F1oiNwxvrS_FRiL0G07UVsxPZE4/exec';
  const CONFIG = {
    apiKey: 'AIzaSyDse3UCwboAneei4QM0KG468IkB8UeyG50',
    authDomain: 'arcos-residentes.firebaseapp.com',
    projectId: 'arcos-residentes',
    storageBucket: 'arcos-residentes.firebasestorage.app',
    messagingSenderId: '359067671558',
    appId: '1:359067671558:web:f0395d4220d5b5f40d7787',
    measurementId: 'G-LXQ2EWZLS0'
  };
  const VAPID = 'BNdhd8uJxRm7NgTovRjqUOvNkXQczHSaDHhDDnq1BtywcBNVLtby-_OdY5CCLCN7ElzNIaf_eqtYKAeaSdiqNnQ';
  const FCM_KEY = 'tokenNotificacionesArcos';
  const DEVICE_KEY = 'deviceIdNotificacionesArcos';
  let modal, boton, estado, pagina, ocupado = false, confirmado = false;
  let sdkPromise = null, sesion = '', overflowAnterior = '';
  let ultimaRevision = 0;
  const REVISION_MS = 30 * 60 * 1000;
  const CONFIRMACION_KEY = 'arcosPermisoConfirmado13DIC26';
  function confirmacionReciente() {
    try {
      const c = JSON.parse(sessionStorage.getItem(CONFIRMACION_KEY) || 'null');
      return c && c.sesion === sesion && c.token === localStorage.getItem(FCM_KEY) &&
        !!c.token && c.deviceId === localStorage.getItem(DEVICE_KEY) &&
        Date.now() >= c.fecha && Date.now() - c.fecha < REVISION_MS ? c.fecha : 0;
    } catch(e) { return 0; }
  }
  function invalidarConfirmacion() {
    confirmado = false; ultimaRevision = 0;
    try { sessionStorage.removeItem(CONFIRMACION_KEY); } catch(e) {}
  }

  function idAleatorio() {
    if (window.crypto && typeof crypto.randomUUID === 'function') return crypto.randomUUID();
    if (!window.crypto || !crypto.getRandomValues) throw new Error('Navegador sin generador seguro.');
    return Array.from(crypto.getRandomValues(new Uint8Array(16)), n => n.toString(16).padStart(2,'0')).join('');
  }
  function dispositivoId() {
    let id = localStorage.getItem(DEVICE_KEY);
    if (!id) { id = idAleatorio(); localStorage.setItem(DEVICE_KEY, id); }
    return id;
  }
  function dispositivoDatos() {
    const ua = navigator.userAgent || '';
    if (/iPhone/i.test(ua)) return {dispositivo:'iPhone', plataforma:'iOS'};
    if (/iPad/i.test(ua) || (/Macintosh/i.test(ua) && navigator.maxTouchPoints > 1)) return {dispositivo:'iPad', plataforma:'iPadOS'};
    if (/Android/i.test(ua)) return {dispositivo:'Android', plataforma:'Android'};
    if (/Windows/i.test(ua)) return {dispositivo:'PC', plataforma:'Windows'};
    if (/Macintosh|Mac OS X/i.test(ua)) return {dispositivo:'Mac', plataforma:'macOS'};
    return {dispositivo:'Navegador', plataforma:navigator.platform || ''};
  }
  function dispositivoPermitido() {
    return ['iPhone','iPad','Android'].includes(dispositivoDatos().dispositivo);
  }
  function appInstalada() {
    return navigator.standalone === true ||
      (typeof window.matchMedia === 'function' && window.matchMedia('(display-mode: standalone)').matches);
  }
  function entornoPermitido() { return dispositivoPermitido() && appInstalada(); }
  function permiso() { return 'Notification' in window ? Notification.permission : 'incompatible'; }
  function texto(mensaje, etiqueta, deshabilitado) {
    estado.textContent = mensaje;
    boton.textContent = etiqueta;
    boton.disabled = !!deshabilitado;
  }
  function bloquear() {
    if (!modal.hidden) return;
    overflowAnterior = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    pagina.inert = true;
    pagina.setAttribute('aria-hidden','true');
    modal.hidden = false;
    modal.focus();
  }
  function desbloquear() {
    const estabaBloqueado = !modal.hidden;
    modal.hidden = true;
    pagina.style.visibility = '';
    pagina.inert = false;
    pagina.removeAttribute('aria-hidden');
    if (estabaBloqueado) document.body.style.overflow = overflowAnterior;
  }
  function construir() {
    const style = document.createElement('style');
    style.textContent = `
      #arcosPermisoModal[hidden]{display:none!important}
      #arcosPermisoModal{position:fixed;inset:0;z-index:2147483646;display:flex;align-items:center;justify-content:center;padding:20px;background:rgba(15,35,49,.68);backdrop-filter:blur(5px);-webkit-backdrop-filter:blur(5px);overflow:auto;overscroll-behavior:contain;outline:none}
      #arcosPermisoModal .apn-caja{width:100%;max-width:420px;max-height:100%;overflow:auto;background:#fff;border-radius:24px;padding:30px 23px;text-align:center;box-shadow:0 20px 60px rgba(0,0,0,.24);font-family:Arial,Helvetica,sans-serif;color:#204d5d}
      #arcosPermisoModal .apn-icono{width:82px;height:82px;margin:0 auto 19px;background:#e7f0f4;border-radius:50%;display:grid;place-items:center;font-size:43px}
      #arcosPermisoModal h2{font-size:24px;margin:0 0 13px;color:#204d5d}
      #arcosPermisoModal p{font-size:15px;line-height:1.5;color:#718198;margin:0 0 15px}
      #arcosPermisoEstado{font-size:13px!important;color:#204d5d!important;font-weight:700;white-space:pre-line;min-height:22px}
      #arcosPermisoBoton{width:100%;min-height:54px;border:0;border-radius:15px;background:#204d5d;color:white;font-size:15px;font-weight:800;padding:13px;cursor:pointer}
      #arcosPermisoBoton:disabled{opacity:.6;cursor:wait}
      #arcosPermisoSalir{width:100%;min-height:44px;margin-top:10px;border:1px solid #dce5ef;border-radius:12px;background:white;color:#204d5d;font-weight:700;cursor:pointer}
      #arcosPermisoModal .apn-ayuda{font-size:11px;margin:13px 0 0;color:#718198}
    `;
    document.head.appendChild(style);
    modal = document.createElement('div');
    modal.id = 'arcosPermisoModal';
    modal.hidden = true;
    modal.tabIndex = -1;
    modal.setAttribute('role','dialog');
    modal.setAttribute('aria-modal','true');
    modal.setAttribute('aria-labelledby','arcosPermisoTitulo');
    modal.innerHTML = `<section class="apn-caja"><div class="apn-icono" aria-hidden="true">🔔</div><h2 id="arcosPermisoTitulo">Activar notificaciones</h2><p>Mantente informado sobre tus accesos, avisos de seguridad, alertas vecinales y comunicados importantes de Arcos del Poniente.</p><p id="arcosPermisoEstado" role="status" aria-live="polite">Comprobando notificaciones...</p><button id="arcosPermisoBoton" type="button" disabled>REVISANDO...</button><button id="arcosPermisoSalir" type="button">CERRAR SESIÓN</button><p class="apn-ayuda">Si necesitas ingresar o tienes una emergencia, comunícate directamente con caseta.</p></section>`;
    document.body.appendChild(modal);
    boton = document.getElementById('arcosPermisoBoton');
    estado = document.getElementById('arcosPermisoEstado');
    boton.addEventListener('click', activar);
    const salir = document.getElementById('arcosPermisoSalir');
    salir.addEventListener('click', () => {
      invalidarConfirmacion();
      sessionStorage.removeItem('tokenResidente');
      sessionStorage.removeItem('residente');
      window.location.replace('login.html');
    });
    modal.addEventListener('keydown', e => {
      if (e.key === 'Escape') e.preventDefault();
      if (e.key === 'Tab') {
        e.preventDefault();
        (boton.disabled || document.activeElement === boton ? salir : boton).focus();
      }
    });
  }
  function conLimite(promesa, ms, mensaje) {
    let timer;
    return Promise.race([promesa, new Promise((_,reject) => { timer = setTimeout(() => reject(new Error(mensaje)),ms); })]).finally(() => clearTimeout(timer));
  }
  function cargarSDK() {
    if (!sdkPromise) {
      sdkPromise = Promise.all([
        import('https://www.gstatic.com/firebasejs/12.17.0/firebase-app.js'),
        import('https://www.gstatic.com/firebasejs/12.17.0/firebase-messaging.js')
      ]).catch(error => { sdkPromise = null; throw error; });
    }
    return conLimite(sdkPromise,15000,'No se pudo cargar Firebase.');
  }
  async function obtenerTokenReal() {
    const [appSdk, msgSdk] = await cargarSDK();
    if (!(await msgSdk.isSupported())) throw new Error('Este navegador no es compatible con las notificaciones.');
    const app = appSdk.getApps().find(a => a.name === '[DEFAULT]') || appSdk.initializeApp(CONFIG);
    const registro = await conLimite(navigator.serviceWorker.register('./service-worker.js',{scope:'./'}),15000,'No se pudo preparar el servicio de notificaciones.');
    await conLimite(navigator.serviceWorker.ready,15000,'El servicio de notificaciones no está listo.');
    const token = await conLimite(msgSdk.getToken(msgSdk.getMessaging(app),{vapidKey:VAPID,serviceWorkerRegistration:registro}),25000,'Firebase no respondió.');
    if (!token) throw new Error('Firebase no devolvió un token.');
    return token;
  }
  function registrar(token) {
    return new Promise((resolve,reject) => {
      const requestId = idAleatorio();
      const iframe = document.createElement('iframe');
      iframe.name = 'arcosPermisoFrame_' + requestId.replace(/[^a-zA-Z0-9]/g,'');
      iframe.hidden = true;
      iframe.title = 'Registro de notificaciones';
      const form = document.createElement('form');
      form.hidden = true; form.method = 'post'; form.action = BACKEND; form.target = iframe.name;
      const id = dispositivoId();
      const campos = {accion:'notificacionesRegistrar',token:sesion,requestId:requestId,fcmToken:token,deviceId:id,...dispositivoDatos()};
      Object.entries(campos).forEach(([name,value]) => {const input=document.createElement('input');input.type='hidden';input.name=name;input.value=value;form.appendChild(input);});
      let finalizado=false, timer=null, reloj=null, limpiezaConsulta=null, consultas=0;
      function terminar(error) {
        if(finalizado)return; finalizado=true;clearTimeout(timer);clearTimeout(reloj);
        if(limpiezaConsulta)limpiezaConsulta(); form.remove();iframe.remove();
        error?reject(error):resolve(true);
      }
      function consultar() {
        if(finalizado)return;
        if(++consultas>35){terminar(new Error('No se confirmó el registro. Intenta nuevamente.'));return;}
        const cb='arcosPermisoCb_'+idAleatorio().replace(/[^a-zA-Z0-9]/g,'');
        const script=document.createElement('script');let terminado=false,watchdog;
        function limpiar(){if(terminado)return;terminado=true;clearTimeout(watchdog);delete window[cb];script.remove();limpiezaConsulta=null;}
        function repetir(){if(terminado||finalizado)return;limpiar();timer=setTimeout(consultar,700);}
        limpiezaConsulta=limpiar;
        window[cb]=function(r){if(terminado||finalizado)return;limpiar();const d=r&&r.datos;
          if(!r||!r.ok||!d){terminar(new Error('No se pudo confirmar el registro.'));return;}
          if(d.estado==='PENDIENTE'){timer=setTimeout(consultar,700);return;}
          if(d.estado==='LISTO'&&d.resultado&&d.resultado.ok&&d.resultado.datos&&d.resultado.datos.registrado===true&&d.resultado.datos.deviceId===id){terminar();return;}
          terminar(new Error('El servidor no confirmó el registro del dispositivo.'));
        };
        script.src=BACKEND+'?api=operacionEstado&requestId='+encodeURIComponent(requestId)+'&callback='+encodeURIComponent(cb)+'&t='+Date.now();
        script.onerror=repetir;watchdog=setTimeout(repetir,8000);document.body.appendChild(script);
      }
      document.body.append(iframe,form);
      reloj=setTimeout(()=>terminar(new Error('El servidor tardó demasiado. Intenta nuevamente.')),45000);
      try{form.submit();timer=setTimeout(consultar,700);}catch(e){terminar(new Error('No se pudo enviar el registro.'));}
    });
  }
  function mostrarEstadoPermiso() {
    invalidarConfirmacion();bloquear();
    if (!dispositivoPermitido()) {
      texto('El acceso de residentes está disponible únicamente desde iPhone, iPad o Android. No se permite ingresar desde computadoras.','ACCESO NO DISPONIBLE',true);
      return;
    }
    if (!appInstalada()) {
      texto('Abre Arcos del Poniente desde el icono de la aplicación instalada en tu pantalla de inicio.','VOLVER A COMPROBAR',false);
      return;
    }
    const p=permiso();
    if(p==='denied') texto('Las notificaciones están bloqueadas. Actívalas en los ajustes de notificaciones del dispositivo o navegador y vuelve aquí.','VOLVER A COMPROBAR',false);
    else if(p==='incompatible'||!('serviceWorker' in navigator)) texto('Este navegador no admite notificaciones. En iPhone o iPad, abre la aplicación desde su icono en la pantalla de inicio.','VOLVER A COMPROBAR',false);
    else if(p==='granted') texto('Confirma el registro de este dispositivo para continuar.','ACTIVAR NOTIFICACIONES',false);
    else texto('Para continuar, debes activar las notificaciones.','ACTIVAR NOTIFICACIONES',false);
  }
  async function verificarRegistro() {
    if (!entornoPermitido()) throw new Error('Abre la aplicación instalada desde un dispositivo móvil.');
    const token = await obtenerTokenReal();
    if(permiso()!=='granted')throw new Error('El permiso de notificaciones ya no está activo.');
    if(sessionStorage.getItem('tokenResidente')!==sesion)throw new Error('La sesión cambió. Vuelve a iniciar sesión.');
    await registrar(token);
    if(!entornoPermitido()||permiso()!=='granted'||sessionStorage.getItem('tokenResidente')!==sesion)throw new Error('El dispositivo, el permiso o la sesión cambió.');
    localStorage.setItem(FCM_KEY,token);
    confirmado=true;ultimaRevision=Date.now();
    try { sessionStorage.setItem(CONFIRMACION_KEY, JSON.stringify({sesion,token,deviceId:dispositivoId(),fecha:ultimaRevision})); } catch(e) {}
    desbloquear();
    // El menú pudo iniciar sus consultas antes de autorizar la sesión.
    if (typeof cargarPendientesChatMenu === 'function') cargarPendientesChatMenu();
    if (typeof cargarNipResidente === 'function') {
      let intentos = 0;
      const actualizarNip = () => {
        if (!confirmado || sessionStorage.getItem('tokenResidente') !== sesion) return;
        if (typeof OPERACION !== 'undefined' && OPERACION) {
          if (++intentos < 20) setTimeout(actualizarNip, 1000);
          return;
        }
        cargarNipResidente();
      };
      actualizarNip();
    }
  }
  async function activar() {
    if(ocupado)return;
    if(!entornoPermitido()){mostrarEstadoPermiso();return;}
    ocupado=true;bloquear();texto('Activando notificaciones...','ACTIVANDO...',true);
    try {
      // Solicitar permiso directamente desde el gesto del usuario, antes de otros await.
      if(permiso()==='default')await Notification.requestPermission();
      if(permiso()!=='granted'||!('serviceWorker' in navigator)){mostrarEstadoPermiso();return;}
      await verificarRegistro();
    } catch(e) { invalidarConfirmacion();bloquear();texto('No se pudo confirmar la activación. '+e.message,'REINTENTAR',false); }
    finally { ocupado=false; }
  }
  async function revisar() {
    if(ocupado)return;
    if(!entornoPermitido()||permiso()!=='granted'||!('serviceWorker' in navigator)){mostrarEstadoPermiso();return;}
    if(confirmado && confirmacionReciente()){desbloquear();return;}
    ocupado=true;
    if (!modal.hidden) texto('Comprobando el registro de tu dispositivo...','REVISANDO...',true);
    try{await verificarRegistro();}
    catch(e){if(permiso()!=='granted'){mostrarEstadoPermiso();}else{invalidarConfirmacion();bloquear();texto('No se pudo confirmar el registro. '+e.message,'REINTENTAR',false);}}
    finally{ocupado=false;}
  }
  function revisarAlVolver() {
    if(document.visibilityState!=='visible')return;
    if(!entornoPermitido()||permiso()!=='granted'){if(!ocupado)mostrarEstadoPermiso();return;}
    // Reutilizar únicamente confirmaciones recientes de la misma sesión/dispositivo.
    if(confirmado&&!confirmacionReciente())confirmado=false;
    if(!confirmado)revisar();
  }
  function iniciar() {
    sesion=sessionStorage.getItem('tokenResidente')||'';
    const datos=sessionStorage.getItem('residente');
    if(!sesion||!datos)return;
    try{const r=JSON.parse(datos);if(!r||!r.nombre||!r.idQr)return;}catch(e){return;}
    pagina=document.querySelector('.pagina');if(!pagina||document.getElementById('arcosPermisoModal'))return;
    construir();
    // El menú permanece visible; los controles esperan confirmación.
    pagina.addEventListener('click', function(e) {
      const control = e.target.closest('a,button');
      if (!control || control.classList.contains('cerrar')) return;
      if (entornoPermitido() && permiso()==='granted' && confirmado && confirmacionReciente()) return;
      e.preventDefault(); e.stopImmediatePropagation();
      if (!entornoPermitido() || permiso()!=='granted') mostrarEstadoPermiso();
      else {
        if (typeof mostrarMensajeNip === 'function') mostrarMensajeNip('Comprobando notificaciones. Intenta nuevamente en unos segundos.');
        if (!ocupado) { confirmado=false; revisar(); }
      }
    }, true);
    desbloquear();
    const inicioSeguro = document.getElementById('arcosInicioSeguro');
    if (inicioSeguro) inicioSeguro.hidden = true;
    if(entornoPermitido()&&permiso()==='granted'&&('serviceWorker' in navigator)) {
      ultimaRevision=confirmacionReciente(); confirmado=!!ultimaRevision;
    }
    revisar();
    document.addEventListener('visibilitychange',revisarAlVolver);
    window.addEventListener('pageshow',revisarAlVolver);
    window.addEventListener('focus',revisarAlVolver);
    // No confiar únicamente en el token guardado: comprobar el permiso durante el uso.
    setInterval(()=>{if(document.visibilityState==='visible'&&!ocupado&&(!entornoPermitido()||permiso()!=='granted')&&modal.hidden)mostrarEstadoPermiso();},1000);
  }
  if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',iniciar,{once:true});else iniciar();
})();
