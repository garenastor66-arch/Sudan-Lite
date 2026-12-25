import React, { useEffect, useMemo, useState } from 'react';
import { createClient } from './lib/sudan-db';
import { Home, Search, MessageCircle, Bell, UserRound, LogOut, ImagePlus, Heart, MessageSquare, Send, Menu, X, Sun, Moon, LoaderCircle, Users, Globe2 } from 'lucide-react';

const config = {
  baseUrl: import.meta.env.VITE_SUDAN_DB_URL,
  projectId: import.meta.env.VITE_SUDAN_DB_PROJECT_ID,
  apiKey: import.meta.env.VITE_SUDAN_DB_API_KEY
};
const dbReady = Object.values(config).every(Boolean);
const db = dbReady ? createClient(config) : null;
const pick = (r) => r?.data ?? r?.items ?? r?.results ?? r ?? [];
const idOf = (x) => x?.id || x?._id || x?.userId;
const dateLabel = (v) => { try { return new Date(v).toLocaleString('ar'); } catch { return ''; } };

export default function App() {
  const [user, setUser] = useState(null), [mode, setMode] = useState('login'), [email, setEmail] = useState(''), [password, setPassword] = useState(''), [name, setName] = useState('');
  const [busy, setBusy] = useState(false), [error, setError] = useState(''), [notice, setNotice] = useState('');
  const [tab, setTab] = useState('home'), [posts, setPosts] = useState([]), [conversations, setConversations] = useState([]), [activeChat, setActiveChat] = useState(null), [messages, setMessages] = useState([]);
  const [draft, setDraft] = useState(''), [chatDraft, setChatDraft] = useState(''), [file, setFile] = useState(null), [search, setSearch] = useState(''), [dark, setDark] = useState(true);
  const [profile, setProfile] = useState({}), [people, setPeople] = useState([]);

  const userId = idOf(user) || user?.user?.id || user?.user?._id;
  const emailValue = user?.email || user?.user?.email || email;
  const displayName = user?.displayName || user?.user?.displayName || user?.name || user?.user?.name || emailValue?.split('@')[0] || 'مستخدم';

  useEffect(() => { document.documentElement.lang = 'ar'; document.documentElement.dir = 'rtl'; }, []);
  useEffect(() => { if (user) refreshAll(); }, [user]);
  async function refreshAll() {
    await Promise.all([loadPosts(), loadConversations(), loadPeople()]);
  }
  async function loadPosts() {
    try { const r = await db.collection('posts').list({ orderBy: 'createdAt:desc', limit: 50, nocache: true }); setPosts(Array.isArray(pick(r)) ? pick(r) : []); }
    catch (e) { setError('تعذر تحميل المنشورات: ' + e.message); }
  }
  async function loadPeople() {
    try { const r = await db.collection('profiles').list({ limit: 50, nocache: true }); setPeople((Array.isArray(pick(r)) ? pick(r) : []).filter(p => idOf(p) !== userId)); } catch {}
  }
  async function loadConversations() {
    try { const r = await db.chat.listConversations(); setConversations(Array.isArray(pick(r)) ? pick(r) : []); } catch (e) { console.warn(e); }
  }
  async function submitAuth(e) {
    e.preventDefault(); setError(''); setBusy(true);
    try {
      const result = mode === 'register' ? await db.auth.register(email.trim(), password, name.trim()) : await db.auth.login(email.trim(), password);
      setUser(result.user || result); setNotice(mode === 'register' ? 'تم إنشاء حسابك بنجاح' : 'مرحباً بعودتك');
    } catch (e) { setError(e.message || 'تعذر تسجيل الدخول'); } finally { setBusy(false); }
  }
  async function logout() { try { await db.auth.logout(); } catch {} setUser(null); setPosts([]); setConversations([]); setActiveChat(null); }
  async function createPost(e) {
    e.preventDefault(); if (!draft.trim() && !file) return; setBusy(true); setError('');
    try {
      let attachment = null;
      if (file) attachment = await db.storage.upload(file, { folder: '/posts', access: 'public' });
      await db.collection('posts').add({ text: draft.trim(), authorId: userId, authorName: displayName, authorEmail: emailValue, attachment, createdAt: new Date().toISOString(), likes: [], commentsCount: 0 });
      setDraft(''); setFile(null); await loadPosts(); setNotice('تم نشر منشورك');
    } catch (e) { setError('لم نتمكن من نشر المنشور: ' + e.message); } finally { setBusy(false); }
  }
  async function likePost(post) {
    const id = idOf(post), likes = Array.isArray(post.likes) ? post.likes : [];
    const next = likes.includes(userId) ? likes.filter(x => x !== userId) : [...likes, userId];
    setPosts(old => old.map(p => idOf(p) === id ? { ...p, likes: next } : p));
    try { await db.collection('posts').update(id, { likes: next }); } catch (e) { setError('تعذر حفظ الإعجاب: ' + e.message); await loadPosts(); }
  }
  async function openChat(person) {
    setError('');
    try {
      const result = await db.chat.createConversation({ type: 'direct', participantIds: [userId, idOf(person)] });
      const conv = result.conversation || result.data || result;
      setActiveChat(conv); await loadMessages(conv.id || conv._id);
      setTab('messages');
    } catch (e) { setError('تعذر فتح المحادثة: ' + e.message); }
  }
  async function loadMessages(id) {
    try { const r = await db.chat.getMessages(id, { limit: 50 }); const arr = pick(r); setMessages(Array.isArray(arr) ? arr : []); await db.chat.markRead(id); }
    catch (e) { setError('تعذر تحميل الرسائل: ' + e.message); }
  }
  async function sendMessage(e) {
    e.preventDefault(); const id = activeChat?.id || activeChat?._id; if (!chatDraft.trim() || !id) return;
    try { const r = await db.chat.sendMessage(id, { text: chatDraft.trim() }); const msg = r.message || r.data || r; setMessages(old => [...old, msg]); setChatDraft(''); }
    catch (e) { setError('تعذر إرسال الرسالة: ' + e.message); }
  }
  async function searchUsers(e) {
    e.preventDefault(); try { const r = await db.collection('profiles').list({ search, limit: 30, nocache: true }); setPeople(Array.isArray(pick(r)) ? pick(r) : []); } catch (e) { setError(e.message); }
  }
  async function saveProfile(e) {
    e.preventDefault();
    try {
      const data = { displayName: profile.displayName || displayName, bio: profile.bio || '', userId, email: emailValue, updatedAt: new Date().toISOString() };
      await db.collection('profiles').add(data, userId); setNotice('تم حفظ الملف الشخصي'); await loadPeople();
    } catch (e) { setError('تعذر حفظ الملف الشخصي: ' + e.message); }
  }

  if (!dbReady) return <main className="setup"><div className="setup-card"><div className="brand-mark">س</div><h1>سودان لايت</h1><p>أكمل إعداد الاتصال بقاعدة SUDAN DATABASE.</p><code>VITE_SUDAN_DB_URL</code><code>VITE_SUDAN_DB_PROJECT_ID</code><code>VITE_SUDAN_DB_API_KEY</code><small>أضف القيم في ملف .env.local قبل تشغيل التطبيق.</small></div></main>;
  if (!user) return <main className="auth-shell"><section className="auth-art"><div className="brand-mark large">س</div><span className="eyebrow">مجتمع يجمعنا</span><h1>سودان لايت</h1><p>مساحتك للتواصل ومشاركة اللحظات والأفكار مع الناس.</p><div className="orb orb1"/><div className="orb orb2"/></section><section className="auth-panel"><form className="auth-card" onSubmit={submitAuth}><div className="mini-brand"><span className="brand-mark">س</span><b>سودان لايت</b></div><h2>{mode === 'register' ? 'أنشئ حسابك' : 'مرحباً بعودتك'}</h2><p className="muted">سجّل باستخدام بريدك الإلكتروني وكلمة المرور.</p>{mode === 'register' && <label>الاسم الظاهر<input value={name} onChange={e=>setName(e.target.value)} placeholder="اسمك" required/></label>}<label>البريد الإلكتروني<input type="email" value={email} onChange={e=>setEmail(e.target.value)} placeholder="name@example.com" required/></label><label>كلمة المرور<input type="password" value={password} onChange={e=>setPassword(e.target.value)} placeholder="••••••••" minLength="6" required/></label>{error && <div className="error">{error}</div>}<button className="primary wide" disabled={busy}>{busy ? <LoaderCircle className="spin"/> : mode === 'register' ? 'إنشاء الحساب' : 'تسجيل الدخول'}</button><button type="button" className="text-button" onClick={()=>{setMode(mode==='login'?'register':'login');setError('')}}>{mode==='login'?'ليس لديك حساب؟ أنشئ حساباً':'لديك حساب؟ سجّل الدخول'}</button><small className="secure-note">المصادقة داخل التطبيق بالبريد وكلمة المرور فقط.</small></form></section></main>;

  return <div className={dark ? 'app dark' : 'app light'}>
    <header className="topbar"><div className="brand"><span className="brand-mark">س</span><b>سودان لايت</b></div><form className="top-search" onSubmit={searchUsers}><Search size={17}/><input value={search} onChange={e=>setSearch(e.target.value)} placeholder="ابحث عن أشخاص..."/></form><div className="top-actions"><button className="icon-btn" onClick={()=>setDark(!dark)} title="تغيير المظهر">{dark?<Sun/>:<Moon/>}</button><button className="icon-btn" onClick={logout} title="تسجيل الخروج"><LogOut/></button><div className="avatar">{displayName.slice(0,1).toUpperCase()}</div></div></header>
    <div className="layout"><aside className="sidebar"><div className="side-user"><div className="avatar big">{displayName.slice(0,1).toUpperCase()}</div><b>{displayName}</b><small>{emailValue}</small></div><nav>{[['home',Home,'الرئيسية'],['messages',MessageCircle,'الرسائل'],['people',Users,'الأشخاص'],['profile',UserRound,'ملفي الشخصي']].map(([key,Icon,label])=><button key={key} className={tab===key?'nav-item active':'nav-item'} onClick={()=>setTab(key)}><Icon size={19}/>{label}</button>)}</nav><div className="sidebar-bottom"><Globe2 size={16}/> مجتمع سوداني للجميع</div></aside>
    <main className="content">
      {error && <div className="notice error">{error}<button onClick={()=>setError('')}><X size={15}/></button></div>}{notice && <div className="notice success">{notice}<button onClick={()=>setNotice('')}><X size={15}/></button></div>}
      {tab==='home' && <><div className="page-heading"><div><span className="eyebrow">مساحتك الاجتماعية</span><h1>آخر المنشورات</h1></div><button className="soft-btn" onClick={loadPosts}>تحديث</button></div><form className="composer" onSubmit={createPost}><div className="composer-top"><div className="avatar">{displayName.slice(0,1).toUpperCase()}</div><textarea value={draft} onChange={e=>setDraft(e.target.value)} placeholder="ماذا يدور في بالك؟" rows="2"/></div>{file && <div className="file-chip">{file.name}<button type="button" onClick={()=>setFile(null)}><X size={14}/></button></div>}<div className="composer-bottom"><label className="attach"><ImagePlus size={18}/> صورة أو ملف<input type="file" accept="image/*,video/*" onChange={e=>setFile(e.target.files?.[0]||null)} hidden/></label><button className="primary" disabled={busy || (!draft.trim()&&!file)}>{busy?'جارٍ النشر...':'نشر'}</button></div></form><div className="feed">{posts.map((p,i)=><article className="post" key={idOf(p)||i}><div className="post-head"><div className="avatar">{(p.authorName||'س').slice(0,1)}</div><div className="post-author"><b>{p.authorName||'مستخدم سودان لايت'}</b><small>{dateLabel(p.createdAt)}</small></div></div>{p.text && <p className="post-text">{p.text}</p>}{p.attachment?.url && (p.attachment.mimeType?.startsWith('video')?<video controls src={p.attachment.url}/>:<img className="post-media" src={p.attachment.url} alt="مرفق المنشور"/>)}<div className="post-actions"><button onClick={()=>likePost(p)} className={(p.likes||[]).includes(userId)?'liked':''}><Heart size={18}/>{(p.likes||[]).length||0} إعجاب</button><button><MessageSquare size={18}/> تعليق</button></div></article>)}{!posts.length&&<div className="empty"><div className="empty-icon"><Globe2/></div><h3>لا توجد منشورات بعد</h3><p>كن أول من يشارك شيئاً مع المجتمع.</p></div>}</div></>}
      {tab==='messages' && <section className="messages-page"><div className="page-heading"><div><span className="eyebrow">تواصل مباشرة</span><h1>الرسائل</h1></div><button className="soft-btn" onClick={loadConversations}>تحديث</button></div><div className="chat-layout"><div className="conversation-list">{conversations.map((c,i)=><button className={'conversation '+((activeChat?.id||activeChat?._id)===(c.id||c._id)?'selected':'')} key={idOf(c)||i} onClick={()=>{setActiveChat(c);loadMessages(c.id||c._id)}}><div className="avatar">{(c.title||'م').slice(0,1)}</div><div><b>{c.title||c.name||'محادثة'}</b><small>{c.lastMessage?.text||'افتح المحادثة'}</small></div></button>)}{!conversations.length&&<p className="muted empty-small">لا توجد محادثات بعد. ابدأ محادثة من صفحة الأشخاص.</p>}</div><div className="chat-window">{activeChat?<><div className="chat-title"><b>{activeChat.title||activeChat.name||'محادثة'}</b></div><div className="message-list">{messages.map((m,i)=><div key={idOf(m)||i} className={'bubble '+(m.senderId===userId?'mine':'')}>{m.text}<small>{dateLabel(m.createdAt)}</small></div>)}</div><form className="chat-compose" onSubmit={sendMessage}><input value={chatDraft} onChange={e=>setChatDraft(e.target.value)} placeholder="اكتب رسالتك..."/><button className="primary" disabled={!chatDraft.trim()}><Send size={18}/></button></form></>:<div className="empty"><MessageCircle/><h3>اختر محادثة</h3><p>رسائلك الخاصة ستظهر هنا.</p></div>}</div></div></section>}
      {tab==='people' && <><div className="page-heading"><div><span className="eyebrow">اكتشف المجتمع</span><h1>الأشخاص</h1></div></div><div className="people-grid">{people.map((p,i)=><div className="person-card" key={idOf(p)||i}><div className="avatar big">{(p.displayName||p.name||'م').slice(0,1)}</div><b>{p.displayName||p.name||p.email||'مستخدم'}</b><small>{p.bio||'عضو في سودان لايت'}</small><button className="primary" onClick={()=>openChat(p)}><MessageCircle size={16}/> مراسلة</button></div>)}{!people.length&&<div className="empty"><Users/><h3>لا يوجد أشخاص للعرض</h3><p>سيظهر المستخدمون بعد إنشاء ملفاتهم الشخصية.</p></div>}</div></>}
      {tab==='profile' && <section className="profile-card"><div className="cover"></div><div className="profile-body"><div className="avatar profile-avatar">{displayName.slice(0,1).toUpperCase()}</div><h2>{displayName}</h2><p className="muted">{emailValue}</p><form onSubmit={saveProfile}><label>الاسم الظاهر<input value={profile.displayName??displayName} onChange={e=>setProfile({...profile,displayName:e.target.value})}/></label><label>نبذة عنك<textarea value={profile.bio||''} onChange={e=>setProfile({...profile,bio:e.target.value})} placeholder="اكتب نبذة قصيرة عنك"/></label><button className="primary">حفظ الملف الشخصي</button></form></div></section>}
    </main><aside className="rightbar"><div className="right-card"><span className="eyebrow">مرحباً بك</span><h3>مجتمع سودان لايت</h3><p>شارك أفكارك، تعرف على أشخاص جدد، وابقَ على تواصل.</p><div className="stat-row"><span>المنشورات</span><b>{posts.length}</b></div><div className="stat-row"><span>المحادثات</span><b>{conversations.length}</b></div></div><div className="right-card tip"><b>تذكير لطيف</b><p>احرص على احترام الآخرين وعدم مشاركة معلوماتك الخاصة.</p></div></aside></div>
  </div>;
}
