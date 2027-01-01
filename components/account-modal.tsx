'use client';
import { FormEvent, useState } from 'react';
import { Check, Loader2, LogOut, ShieldCheck } from 'lucide-react';
import { AccountUser, AVATAR_COLORS } from '@/lib/auth-types';
import { api } from '@/lib/client';
import { Modal } from './common';
import { RecoveryNotice } from './auth-modal';
import './account.css';

export default function AccountModal({ user, onClose, onUpdated, onLoggedOut }: { user: AccountUser; onClose: () => void; onUpdated: (user: AccountUser) => void; onLoggedOut: () => void }) {
  const [tab, setTab] = useState<'profile' | 'password'>('profile');
  const [name, setName] = useState(user.name), [bio, setBio] = useState(user.bio), [color, setColor] = useState(user.avatarColor);
  const [currentPassword, setCurrentPassword] = useState(''), [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false), [error, setError] = useState(''), [message, setMessage] = useState(''), [recovery, setRecovery] = useState('');
  async function submit(e: FormEvent) {
    e.preventDefault(); if (busy) return;
    setBusy(true); setError(''); setMessage('');
    try {
      if (tab === 'profile') {
        const data = await api<{ user: AccountUser }>('/api/auth/profile', 'PATCH', { name, bio, avatarColor: color });
        onUpdated(data.user); setMessage('个人资料已保存');
      } else {
        const data = await api<{ recoveryCode: string }>('/api/auth/password', 'POST', { currentPassword, password });
        setCurrentPassword(''); setPassword(''); setRecovery(data.recoveryCode);
      }
    } catch (e) { setError((e as Error).message); }
    finally { setBusy(false); }
  }
  async function signOut() {
    setBusy(true); setError('');
    try { await api('/api/auth/logout', 'POST', {}); onLoggedOut(); }
    catch (e) { setError((e as Error).message); }
    finally { setBusy(false); }
  }
  return <Modal title={recovery ? '密码已更新，保存新恢复码' : '我的账号'} onClose={() => { if (!busy && !recovery) onClose(); }}>
    {recovery ? <RecoveryNotice code={recovery} username={user.username} onContinue={() => { setRecovery(''); setTab('profile'); setMessage('密码已更新，其他设备已退出登录'); }}/> : <>
      <div className="account-profile-header"><span className="account-avatar" style={{ background: color }}>{name.trim().slice(0, 1) || user.username.slice(0, 1)}</span><div><h3>{name || user.name}</h3><p>@{user.username}</p></div></div>
      <div className="account-tabs"><button className={tab === 'profile' ? 'active' : ''} onClick={() => { setTab('profile'); setError(''); setMessage(''); }}>个人资料</button><button className={tab === 'password' ? 'active' : ''} onClick={() => { setTab('password'); setError(''); setMessage(''); }}>修改密码</button></div>
      <form className="account-form" onSubmit={submit}>
        {tab === 'profile' ? <>
          <label>昵称<input aria-label="个人昵称" value={name} onChange={e => setName(e.target.value)} maxLength={30} required disabled={busy}/></label>
          <label>个人简介<textarea aria-label="个人简介" value={bio} onChange={e => setBio(e.target.value)} maxLength={160} rows={3} placeholder="写下你爱拍的风景，或介绍一下自己" disabled={busy}/></label>
          <label>头像颜色</label><div className="account-colors">{AVATAR_COLORS.map(c => <button type="button" key={c} className={color === c ? 'active' : ''} aria-label={`选择头像色 ${c}`} aria-pressed={color === c} style={{ background: c }} onClick={() => setColor(c)}>{color === c && <Check size={17}/>}</button>)}</div>
          <p className="fine-print">昵称、简介和头像颜色会显示在你发布的作品及评论旁。用户名用于登录。</p>
        </> : <>
          <p className="modal-copy">更新密码后，其他设备会退出登录。我们会提供一份新的账号恢复码。</p>
          <label>当前密码<input aria-label="当前密码" type="password" autoComplete="current-password" value={currentPassword} onChange={e => setCurrentPassword(e.target.value)} maxLength={128} required disabled={busy}/></label>
          <label>新密码<input aria-label="新密码" type="password" autoComplete="new-password" value={password} onChange={e => setPassword(e.target.value)} minLength={12} maxLength={128} placeholder="至少 12 个字符" required disabled={busy}/></label>
        </>}
        {error && <p className="account-error" role="alert">{error}</p>}
        {message && <p className="account-success" role="status"><Check size={15}/>{message}</p>}
        <button className="primary full" disabled={busy}>{busy ? <Loader2 size={17} className="spin"/> : <ShieldCheck size={17}/>} {busy ? '正在保存' : tab === 'profile' ? '保存个人资料' : '更新密码'}</button>
      </form>
      <button type="button" className="text-button danger account-logout" onClick={signOut} disabled={busy}><LogOut size={16}/> 退出当前账号</button>
    </>}
  </Modal>;
}
