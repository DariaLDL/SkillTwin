export const fakeSDK = `
let session=null,listener=()=>{};
const token='sb-ouiafhlpmuabwqpxyxvb-auth-token';
export function createClient(){return {
 auth:{onAuthStateChange(cb){listener=cb;return {data:{subscription:{unsubscribe(){}}}}},
 async getSession(){session=JSON.parse(localStorage.getItem(token)||'null');if(location.hash.includes('type=recovery'))listener('PASSWORD_RECOVERY',session);return {data:{session},error:null}},
 async signInWithPassword({email,password}){if(password==='wrongpass')return {error:Error('Invalid login credentials')};session={user:{id:email.startsWith('two')?'test-two':'test-one',email}};localStorage.setItem(token,JSON.stringify(session));return {data:{session},error:null}},
 async signUp(){return {data:{session:null},error:null}},async resetPasswordForEmail(){return {data:{},error:null}},async updateUser({password}){localStorage.setItem('test:updated-password-length',String(password.length));return {data:{},error:null}},
 async signOut(){session=null;localStorage.removeItem(token);listener('SIGNED_OUT',null);return {error:null}}},
 from(){return {select(){return this},eq(){return this},async maybeSingle(){return {data:JSON.parse(localStorage.getItem('test:remote:'+session.user.id)||'null'),error:null}}}},
 async rpc(name,{p_payload,p_expected_revision}){if(sessionStorage.getItem('test:rpc-offline')==='true')return {data:null,error:Error('Offline test API')};const key='test:remote:'+session.user.id,old=JSON.parse(localStorage.getItem(key)||'null');if((old?.revision||0)!==p_expected_revision)return {data:null,error:null};const next={payload:p_payload,revision:p_expected_revision+1};localStorage.setItem(key,JSON.stringify(next));return {data:next.revision,error:null}}
}}`;

export const sdkRequest = /\/assets\/supabase-[^/]+\.js(?:\?.*)?$/;
