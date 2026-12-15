import React, { useEffect, useMemo, useState } from 'react';
import {
  ArrowLeftRight, ArrowUpRight, BookMarked, BookOpen, Check, ChevronRight,
  Clock3, Compass, HandHeart, Heart, LayoutDashboard, LibraryBig, LockKeyhole,
  LogOut, MapPin, Menu, Plus, Search, Users, X
} from 'lucide-react';

const pause = ms => new Promise(resolve => setTimeout(resolve, ms));
const api = async (path, opts = {}) => {
  const headers = { 'Content-Type': 'application/json', ...(opts.headers || {}) };
  const isRead = !opts.method || opts.method.toUpperCase() === 'GET';
  for (let attempt = 0; ; attempt++) {
    let response;
    try {
      response = await fetch(`/api${path}`, { ...opts, headers });
    } catch (error) {
      if (!isRead || attempt >= 5) throw error;
      await pause(400 * (attempt + 1));
      continue;
    }
    if (response.status === 503 && attempt < 5) {
      await pause(400 * (attempt + 1));
      continue;
    }
    const data = await response.json().catch(() => ({}));
    if (!response.ok) throw new Error(data.error || 'Something went wrong');
    return data;
  }
};

const initials = name => (name || '?').split(' ').map(part => part[0]).slice(0, 2).join('').toUpperCase();
const fmt = date => new Date(date).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' });
const adminOptions = token => ({ headers: { Authorization: `Bearer ${token}` } });

function App() {
  return window.location.pathname.replace(/\/$/, '').startsWith('/admin')
    ? <AdminPortal />
    : <MemberApp />;
}

function MemberApp() {
  const [tab, setTab] = useState('discover');
  const [books, setBooks] = useState([]);
  const [query, setQuery] = useState('');
  const [modal, setModal] = useState('');
  const [selected, setSelected] = useState(null);
  const [notice, setNotice] = useState('');
  const [loading, setLoading] = useState(true);
  const [menu, setMenu] = useState(false);

  const refresh = async () => {
    try {
      setLoading(true);
      setBooks(await api('/books'));
    } catch (error) {
      setNotice(error.message);
    } finally {
      setLoading(false);
    }
  };
  useEffect(() => { refresh(); }, []);
  useEffect(() => {
    if (!notice) return undefined;
    const timer = setTimeout(() => setNotice(''), 3500);
    return () => clearTimeout(timer);
  }, [notice]);

  const visible = useMemo(() => books.filter(book =>
    [book.title, book.author, book.owner, book.location].join(' ').toLowerCase().includes(query.toLowerCase())
  ), [books, query]);

  async function lend(event) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    try {
      await api('/books', { method: 'POST', body: JSON.stringify(Object.fromEntries(form)) });
      setModal('');
      setNotice('Your book is on the shelf. Thank you!');
      await refresh();
    } catch (error) { setNotice(error.message); }
  }

  async function checkout(event) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    try {
      await api('/loans', { method: 'POST', body: JSON.stringify({
        bookId: selected._id, borrower: form.get('borrower'), dueAt: form.get('dueAt')
      }) });
      setModal('');
      setNotice('Borrow record saved. Please contact the owner to arrange the handoff.');
      await refresh();
    } catch (error) { setNotice(error.message); }
  }

  async function joinWaitlist(event) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    try {
      const result = await api('/waitlist', { method: 'POST', body: JSON.stringify({
        bookId: selected._id, memberName: form.get('memberName')
      }) });
      setModal('');
      setNotice(result.alreadyJoined
        ? `You are already on the waitlist at position ${result.position}.`
        : `You joined the waitlist at position ${result.position}.`);
    } catch (error) { setNotice(error.message); }
  }

  const nav = [['discover', 'Discover', Compass], ['shelf', 'All books', LibraryBig]];
  return <div className="app">
    <aside className={`sidebar ${menu ? 'show' : ''}`}>
      <div className="brand"><span className="brandmark"><BookOpen size={21}/></span><span>bookcircle<small>READ. SHARE. REPEAT.</small></span></div>
      <div className="side-label">YOUR COMMUNITY</div>
      <nav>{nav.map(([id, label, Icon]) => <button key={id} className={tab === id ? 'active' : ''} onClick={() => { setTab(id); setMenu(false); }}><Icon size={18}/>{label}</button>)}</nav>
      <div className="side-spacer"/><div className="community"><div className="communityicon"><Users size={18}/></div><div><b>Good books travel.</b><span>Pass one along today.</span></div></div>
    </aside>

    <main className="main">
      <header className="topbar"><button className="menu-btn" onClick={() => setMenu(!menu)}><Menu/></button><div className="crumb">Community <ChevronRight size={14}/> <b>{nav.find(item => item[0] === tab)?.[1]}</b></div><div className="top-actions"><span className="live-dot"/> {books.length} books in the circle <a className="admin-entry-btn" href="/admin"><LockKeyhole size={14}/> Login Admin</a><button className="lend-top" onClick={() => setModal('lend')}><Plus size={16}/> Lend a book</button></div></header>
      {tab === 'discover' && <section className="content">
        <div className="hero"><div className="hero-copy"><span className="eyebrow"><span/> YOUR NEIGHBOURHOOD BOOKSHELF</span><h1>Stories are better<br/>when <em>they travel.</em></h1><p>Find your next favourite read from someone just around the corner.</p><div className="hero-search"><Search size={19}/><input placeholder="Search a title, author, or neighbourhood…" value={query} onChange={event => setQuery(event.target.value)}/><kbd>⌘ K</kbd></div><div className="hero-note"><HandHeart size={17}/> Borrowed with trust, returned with thanks.</div></div><div className="hero-art"><div className="sun"/><div className="art-leaf leaf-a"/><div className="art-leaf leaf-b"/><div className="art-book book-a"><span>THE<br/>GOD OF<br/>SMALL<br/>THINGS</span><i>ARUNDHATI ROY</i></div><div className="art-book book-b"><span>SEA OF<br/>POPPIES</span><i>AMITAV GHOSH</i></div><div className="art-book book-c"><span>A FINE<br/>BALANCE</span><i>ROHINTON MISTRY</i></div><div className="art-flower">✳</div><span className="art-caption">A little free library, everywhere.</span></div></div>
        <div className="section-head"><div><span className="eyebrow muted">THE COMMUNITY SHELF</span><h2>Find a book to love <span>{visible.length}</span></h2></div><button className="text-button" onClick={() => setTab('shelf')}>See the whole shelf <ArrowUpRight size={16}/></button></div>
        {loading ? <div className="loading">Gathering the books…</div> : <BookGrid books={visible} onBorrow={book => { setSelected(book); setModal(book.status === 'available' ? 'borrow' : 'waitlist'); }}/ >}
        <div className="kindness"><span className="kind-icon">✳</span><div><b>Have a book gathering dust?</b><span>Someone nearby might be waiting for exactly that story.</span></div><button onClick={() => setModal('lend')}>Offer a book <ArrowUpRight size={15}/></button></div>
      </section>}

      {tab === 'shelf' && <section className="content subpage"><div className="page-intro"><span className="eyebrow muted">THE CIRCLE, ALL IN ONE PLACE</span><h1>The community shelf</h1><p>Every book offered by a neighbour, ready for its next reader.</p><div className="search-shelf"><Search size={18}/><input placeholder="Try a title, author, member or area" value={query} onChange={event => setQuery(event.target.value)}/></div></div><div className="filter-row"><b>{visible.length} books</b><span>Across {new Set(books.map(book => book.location)).size} neighbourhoods</span></div><div className="shelf-list">{visible.map((book, index) => <div className="shelf-row" key={book._id}><div className={`mini-cover cover-${index % 6}`}><b>{book.title.split(' ').map(word => word[0]).slice(0, 2).join('')}</b></div><div className="shelf-title"><b>{book.title}</b><span>{book.author}</span></div><div className="shelf-owner"><span className="avatar">{initials(book.owner)}</span><span><b>{book.owner}</b><small><MapPin size={12}/>{book.location}</small></span></div><span className={book.status === 'available' ? 'status' : 'status unavailable'}>{book.status === 'available' ? 'Available' : 'On loan'}</span><button className="small-action" onClick={() => { setSelected(book); setModal(book.status === 'available' ? 'borrow' : 'waitlist'); }}>{book.status === 'available' ? 'Borrow' : 'Join waitlist'} <ArrowUpRight size={14}/></button></div>)}</div></section>}
      <footer><span>BOOKCIRCLE <span className="footer-dot">✳</span> MADE FOR READERS, BY READERS</span><span>One good book can travel a long way.</span></footer>
    </main>
    {menu && <button className="scrim" onClick={() => setMenu(false)}/>}
    {notice && <div className="toast"><span>✳</span>{notice}<button onClick={() => setNotice('')}><X size={15}/></button></div>}
    {modal && <MemberModal modal={modal} selected={selected} onClose={() => setModal('')} onLend={lend} onBorrow={checkout} onWaitlist={joinWaitlist}/>}
  </div>;
}

function BookGrid({ books, onBorrow }) {
  return <div className="book-grid">{books.map((book, index) => <article className="book-card" key={book._id}><div className={`cover cover-${index % 6}`}><span className="cover-mark">{book.title.split(' ').map(word => word[0]).slice(0, 2).join('')}</span><b>{book.title}</b><small>{book.author || 'A community favourite'}</small><i className="cover-lines"/></div><div className="card-body"><div className="book-title-row"><div><h3>{book.title}</h3><p>{book.author}</p></div></div><div className="owner-row"><span className="avatar">{initials(book.owner)}</span><div className="owner-text"><b>{book.owner}</b><span><MapPin size={12}/>{book.location}</span></div><span className={book.status === 'available' ? 'status' : 'status unavailable'}>{book.status === 'available' ? 'Available' : 'On loan'}</span></div><button className={`request-btn ${book.status !== 'available' ? 'disabled' : ''}`} onClick={() => onBorrow(book)}>{book.status === 'available' ? 'Ask to borrow' : 'Join the waitlist'} <ArrowUpRight size={15}/></button></div></article>)}</div>;
}

function MemberModal({ modal, selected, onClose, onLend, onBorrow, onWaitlist }) {
  const waitlist = modal === 'waitlist';
  const lend = modal === 'lend';
  return <div className="modal-backdrop" onClick={onClose}><div className="modal" onClick={event => event.stopPropagation()}><button className="modal-close" onClick={onClose}><X size={19}/></button><div className="modal-icon">{lend ? <BookOpen/> : <HandHeart/>}</div><span className="eyebrow muted">{lend ? 'PASS A STORY ALONG' : waitlist ? 'A PLACE IN THE QUEUE' : 'A NEW STORY AWAITS'}</span><h2>{lend ? 'Add to the shelf' : waitlist ? 'Join the waitlist' : 'Ask to borrow'}</h2>
    {!lend && <div className="selected-book"><BookOpen size={20}/><span><b>{selected?.title}</b><small>{selected?.author} · from {selected?.owner} in {selected?.location}</small></span></div>}
    <form onSubmit={lend ? onLend : waitlist ? onWaitlist : onBorrow}>
      {lend ? <><label>Book title<input name="title" placeholder="e.g. A Fine Balance" required autoFocus/></label><label>Author <span className="optional">optional</span><input name="author" placeholder="Who wrote it?"/></label><div className="form-split"><label>Your name<input name="owner" placeholder="What should we call you?" required/></label><label>Your neighbourhood<input name="location" placeholder="e.g. Jayanagar" required/></label></div><button className="submit-btn">Add my book <ArrowUpRight size={17}/></button><p className="form-hint"><Heart size={14}/> Thank you for trusting the circle with your book.</p></>
        : waitlist ? <><label>Your name<input name="memberName" placeholder="What should we call you?" required autoFocus maxLength={80}/></label><button className="submit-btn">Join the waitlist <ArrowUpRight size={16}/></button><p className="form-hint">The owner can contact you when the book is available.</p></>
          : <><label>Your name<input name="borrower" placeholder="What should we call you?" required autoFocus/></label><label>When can you return it?<input name="dueAt" type="date" min={new Date().toISOString().slice(0, 10)} defaultValue={new Date(Date.now() + 28 * 864e5).toISOString().slice(0, 10)} required/></label><button className="submit-btn">Send borrow request <ArrowUpRight size={17}/></button><p className="form-hint"><Heart size={14}/> Contact the owner directly to arrange a handoff.</p></>}
    </form></div></div>;
}

function AdminPortal() {
  const [routePath, setRoutePath] = useState(() => window.location.pathname.replace(/\/$/, '') || '/admin');
  const [token, setToken] = useState('');
  const [pin, setPin] = useState('');
  const [loans, setLoans] = useState([]);
  const [books, setBooks] = useState([]);
  const [waitlist, setWaitlist] = useState([]);
  const [notice, setNotice] = useState('');
  const [loading, setLoading] = useState(false);
  const page = routePath === '/admin/waitlist' ? 'waitlist' : 'loan';

  const navigateAdmin = path => {
    window.history.pushState({}, '', path);
    setRoutePath(path);
  };
  useEffect(() => {
    const handlePopState = () => setRoutePath(window.location.pathname.replace(/\/$/, '') || '/admin');
    window.addEventListener('popstate', handlePopState);
    return () => window.removeEventListener('popstate', handlePopState);
  }, []);

  const loadDashboard = async activeToken => {
    try {
      setLoading(true);
      const [loanRows, waitRows, bookRows] = await Promise.all([
        api('/loans', adminOptions(activeToken)), api('/waitlist', adminOptions(activeToken)), api('/books')
      ]);
      setLoans(loanRows); setWaitlist(waitRows); setBooks(bookRows);
    } catch (error) {
      setNotice(error.message);
      if (/PIN required|session/i.test(error.message)) setToken('');
    } finally { setLoading(false); }
  };
  useEffect(() => { if (token) loadDashboard(token); }, [token]);
  useEffect(() => {
    if (!notice) return undefined;
    const timer = setTimeout(() => setNotice(''), 4000);
    return () => clearTimeout(timer);
  }, [notice]);

  async function login(event) {
    event.preventDefault();
    try {
      const result = await api('/admin/session', { method: 'POST', body: JSON.stringify({ passcode: pin }) });
      setPin(''); setToken(result.token);
      navigateAdmin(routePath === '/admin/waitlist' ? '/admin/waitlist' : '/admin/loan');
      setNotice('Admin portal unlocked.');
    } catch (error) { setNotice(error.message); }
  }
  async function logout() {
    try { await api('/admin/session', { method: 'DELETE', ...adminOptions(token) }); } catch { /* Expired sessions are still cleared locally. */ }
    setToken(''); setLoans([]); setWaitlist([]); navigateAdmin('/admin'); setNotice('Admin portal locked.');
  }
  async function markReturned(id) {
    try {
      await api(`/loans/${id}/return`, { method: 'POST', ...adminOptions(token) });
      setNotice('Marked as returned.');
      await loadDashboard(token);
    } catch (error) { setNotice(error.message); }
  }
  async function removeWaitlist(id) {
    try {
      await api(`/waitlist/${id}`, { method: 'DELETE', ...adminOptions(token) });
      setNotice('Waitlist entry removed.');
      setWaitlist(await api('/waitlist', adminOptions(token)));
    } catch (error) { setNotice(error.message); }
  }

  if (!token) return <div className="app admin-app"><main className="main admin-main"><header className="topbar"><div className="brand"><span className="brandmark"><BookOpen size={21}/></span><span>bookcircle<small>ADMIN PORTAL</small></span></div><a className="text-button" href="/">← Member shelf</a></header><section className="admin-login-wrap"><div className="modal admin-login-card"><div className="modal-icon"><LockKeyhole/></div><span className="eyebrow muted">ADMIN ONLY</span><h1>Admin portal</h1><p className="modal-copy">Enter the shared admin PIN to review loans, overdue books and the waitlist.</p><form onSubmit={login}><label>Shared admin PIN<input name="passcode" type="password" value={pin} onChange={event => setPin(event.target.value)} placeholder="Enter admin PIN" required autoFocus/></label><button className="submit-btn">Open admin portal <LockKeyhole size={16}/></button><p className="form-hint">Ask your group admin for the PIN.</p></form></div></section><footer><span>BOOKCIRCLE <span className="footer-dot">✳</span> ADMIN</span><span>Private admin view</span></footer></main>{notice && <div className="toast"><span>✳</span>{notice}<button onClick={() => setNotice('')}><X size={15}/></button></div>}</div>;

  const overdue = loans.filter(loan => loan.overdue);
  return <div className="app admin-app"><aside className="sidebar"><div className="brand"><span className="brandmark"><BookOpen size={21}/></span><span>bookcircle<small>ADMIN PORTAL</small></span></div><div className="side-label">ADMINISTRATION</div><nav><a className={page === 'loan' ? 'active' : ''} href="/admin/loan" onClick={event => { event.preventDefault(); navigateAdmin('/admin/loan'); }}><LayoutDashboard size={18}/>Loan overview</a><a className={page === 'waitlist' ? 'active' : ''} href="/admin/waitlist" onClick={event => { event.preventDefault(); navigateAdmin('/admin/waitlist'); }}><Users size={18}/>Waitlist <b className="nav-count">{waitlist.length}</b></a></nav><div className="side-spacer"/><div className="community"><div className="communityicon"><LockKeyhole size={18}/></div><div><b>Admin access</b><span>PIN protected session</span></div></div></aside>
    <main className="main"><header className="topbar"><div className="crumb">Admin <ChevronRight size={14}/> <b>{page === 'loan' ? 'Loan overview' : 'Waitlist'}</b></div><div className="top-actions"><a className="text-button" href="/">Member shelf</a><button className="admin-lock-btn" onClick={logout}><LogOut size={14}/> Logout</button></div></header>
      <section className="content subpage" id="overview">{page === 'loan' && <><div className="page-intro"><span className="eyebrow muted">A LITTLE ACCOUNTABILITY GOES A LONG WAY</span><h1>Loan overview</h1><p>See every active loan and its due date or overdue status.</p></div>
        <div className="stats"><div><span className="stat-icon"><ArrowLeftRight size={17}/></span><small>BOOKS OUT</small><b>{loans.length}</b><span>currently in good hands</span></div><div className={overdue.length ? 'stat-warn' : ''}><span className="stat-icon"><Clock3 size={17}/></span><small>PAST DUE</small><b>{overdue.length}</b><span>{overdue.length ? 'A gentle nudge may help' : 'All returns are on track'}</span></div><div><span className="stat-icon"><BookMarked size={17}/></span><small>ON THE SHELF</small><b>{books.filter(book => book.status === 'available').length}</b><span>ready for their next reader</span></div></div>
        <div className="loan-head"><div><h2>Currently on loan</h2><p>Due dates keep everyone on the same page.</p></div><span className="loan-total">{loans.length} active</span></div>
        {loading ? <div className="loading">Loading admin records…</div> : loans.length === 0 ? <div className="empty"><BookOpen size={25}/><h3>All books have found their way home.</h3><p>That is a good feeling.</p></div> : <div className="loan-table"><div className="table-header"><span>BOOK & LENDER</span><span>WITH</span><span>CHECKED OUT</span><span>DUE BACK</span><span>STATUS</span><span/></div>{loans.map(loan => <div className={`loan-row ${loan.overdue ? 'is-overdue' : ''}`} key={loan._id}><div className="loan-book"><span className="tiny-cover"><BookOpen size={17}/></span><span><b>{loan.book?.title}</b><small>from {loan.lender}</small></span></div><div className="loan-person"><span className="avatar">{initials(loan.borrower)}</span>{loan.borrower}</div><span className="date-cell">{fmt(loan.outAt)}</span><span className="date-cell">{fmt(loan.dueAt)}</span><span className={loan.overdue ? 'due overdue-pill' : 'due'}><Clock3 size={13}/>{loan.overdue ? `${Math.ceil((Date.now() - new Date(loan.dueAt)) / 864e5)} days overdue` : 'On track'}</span><button className="return-btn" onClick={() => markReturned(loan._id)} title="Mark as returned"><Check size={16}/> Returned</button></div>)}</div>}
      </>}{page === 'waitlist' && <><div className="page-intro"><span className="eyebrow muted">NEXT READERS IN LINE</span><h1>Waitlist</h1><p>Contact the next reader directly when a copy is returned.</p></div><section className="waitlist-admin"><div className="waitlist-admin-head"><div><h2>Waiting for a book</h2><p>Join order is shown separately for each book.</p></div><span>{waitlist.length} waiting</span></div>{waitlist.length === 0 ? <p className="waitlist-empty">No one is waiting for a book right now.</p> : waitlist.map((entry, index) => <div className="waitlist-entry" key={entry._id}><span className="waitlist-position">{waitlist.slice(0, index + 1).filter(item => String(item.book?._id || item.book) === String(entry.book?._id || entry.book)).length}</span><div><b>{entry.book?.title || 'Book'}</b><small>{entry.memberName} · joined {fmt(entry.joinedAt)}</small></div><button onClick={() => removeWaitlist(entry._id)}>Remove</button></div>)}</section></>}</section><footer><span>BOOKCIRCLE <span className="footer-dot">✳</span> ADMIN</span><span>{loans.length} active loans · {overdue.length} overdue</span></footer>
    </main>{notice && <div className="toast"><span>✳</span>{notice}<button onClick={() => setNotice('')}><X size={15}/></button></div>}
  </div>;
}

export default App;
