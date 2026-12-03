/** HelloCommunity — Browser IndexedDB store.
 *  Caches events, saved items, preferences and Luma/Tavily provider results
 *  so the dashboard works offline and syncs with the Java backend when online.
 */
const DB_NAME='HelloCommunity';const DB_VERSION=1;
const STORE_EVENTS='events';const STORE_SAVED='saved';const STORE_PREFS='prefs';const STORE_PROVIDER='provider';

let dbPromise=null;
function openDB(){
  if(dbPromise)return dbPromise;
  dbPromise=new Promise((resolve,reject)=>{
    const req=indexedDB.open(DB_NAME,DB_VERSION);
    req.onupgradeneeded=()=>{
      const db=req.result;
      if(!db.objectStoreNames.contains(STORE_EVENTS))db.createObjectStore(STORE_EVENTS,{keyPath:'id'});
      if(!db.objectStoreNames.contains(STORE_SAVED))db.createObjectStore(STORE_SAVED,{keyPath:['userId','eventId']});
      if(!db.objectStoreNames.contains(STORE_PREFS))db.createObjectStore(STORE_PREFS,{keyPath:'id'});
      if(!db.objectStoreNames.contains(STORE_PROVIDER))db.createObjectStore(STORE_PROVIDER,{keyPath:'key'});
    };
    req.onsuccess=()=>resolve(req.result);
    req.onerror=()=>reject(req.error);
  });
  return dbPromise;
}
function store(name){return openDB().then(db=>db.transaction(name,'readonly').objectStore(name));}
function storeRW(name){return openDB().then(db=>db.transaction(name,'readwrite').objectStore(name));}

/** Cache a batch of events (replaces prior cache for the same source scope). */
export async function cacheEvents(events){
  const st=await storeRW(STORE_EVENTS);
  await Promise.all(events.map(e=>st.put({...e,cachedAt:Date.now()})));
}
/** Get all cached events. */
export async function getCachedEvents(){
  const st=await store(STORE_EVENTS);return new Promise((resolve,reject)=>{
    const out=[];const cursor=st.openCursor();cursor.onsuccess=()=>{const c=cursor.result;if(c){out.push(c.value);c.continue();}else resolve(out);};cursor.onerror=()=>reject(cursor.error);
  });
}
/** Cache a single event. */
export async function cacheEvent(event){
  const st=await storeRW(STORE_EVENTS);await st.put({...event,cachedAt:Date.now()});
}
/** Remove a cached event by id. */
export async function removeCachedEvent(id){
  const st=await storeRW(STORE_EVENTS);await st.delete(id);
}

/** Saved items: scoped by userId. */
export async function cacheSaved(userId,saved){
  const st=await storeRW(STORE_SAVED);
  await Promise.all(saved.map(e=>st.put({userId,eventId:e.id,cachedAt:Date.now()})));
}
export async function getSaved(userId){
  const st=await store(STORE_SAVED);return new Promise((resolve,reject)=>{
    const out=[];const range=IDBKeyRange.bound([userId,''],[userId,'\uffff']);const cursor=st.openCursor(range);cursor.onsuccess=()=>{const c=cursor.result;if(c){out.push(c.value.eventId);c.continue();}else resolve(out);};cursor.onerror=()=>reject(cursor.error);
  });
}

/** Preferences. */
export async function cachePrefs(prefs){
  const st=await storeRW(STORE_PREFS);await st.put({id:'user',...prefs,cachedAt:Date.now()});
}
export async function getPrefs(){
  const st=await store(STORE_PREFS);return new Promise((resolve,reject)=>{
    const req=st.get('user');req.onsuccess=()=>resolve(req.result);req.onerror=()=>reject(req.error);
  });
}

/** Provider cache (Luma/Tavily raw responses keyed by request signature). */
export async function cacheProvider(key,data){
  const st=await storeRW(STORE_PROVIDER);await st.put({key,data,cachedAt:Date.now()});
}
export async function getProvider(key,maxAgeMs=1000*60*15){
  const st=await store(STORE_PROVIDER);return new Promise((resolve,reject)=>{
    const req=st.get(key);req.onsuccess=()=>{const r=req.result;if(r&&Date.now()-r.cachedAt<maxAgeMs)resolve(r.data);else resolve(null);};req.onerror=()=>reject(req.error);
  });
}
export async function clearProvider(key){
  const st=await storeRW(STORE_PROVIDER);await st.delete(key);
}

/** Clear all provider cache (e.g. on logout). */
export async function clearProviderCache(){
  const st=await storeRW(STORE_PROVIDER);await st.clear();
}
