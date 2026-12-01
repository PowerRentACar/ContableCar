let context;
export async function prepareGoogle(){
  if(context)return context;const c=window.POWER_CONFIG.firebase;
  if(!c?.apiKey||!c?.authDomain||!c?.projectId||!c?.appId)throw new Error('Completa los datos públicos de Firebase en config.js.');
  const [app,sdk]=await Promise.all([import('https://www.gstatic.com/firebasejs/13.4.0/firebase-app.js'),import('https://www.gstatic.com/firebasejs/13.4.0/firebase-auth.js')]);
  const auth=sdk.getAuth(app.initializeApp(c));await sdk.setPersistence(auth,sdk.inMemoryPersistence);auth.languageCode='es';context={auth,sdk};return context;
}
export async function credential(){const {auth,sdk}=context;const p=new sdk.GoogleAuthProvider();p.setCustomParameters({prompt:'select_account'});const r=await sdk.signInWithPopup(auth,p);try{return await r.user.getIdToken(true);}finally{await sdk.signOut(auth);}}
