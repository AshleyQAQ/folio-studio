'use client';
import { FormEvent, useState } from 'react';
import { ArrowLeft, ArrowRight, Check, Copy, Download, Eye, EyeOff, KeyRound, Loader2 } from 'lucide-react';
import { AccountUser } from '@/lib/auth-types';
import { api } from '@/lib/client';
import { download } from '@/lib/render';
import { Modal } from './common';
import './account.css';

export function RecoveryNotice({ code, username, onContinue }: { code: string; username: string; onContinue: () => void }) {
  const [saved, setSaved] = useState(false), [copied, setCopied] = useState(false);
  return <div className="recovery-notice">
    <div className="account-symbol"><KeyRound size={27}/></div>
    <h3>留一把，回家的钥匙。</h3>
    <p>这份恢复码只显示一次。忘记密码时，它能帮你找回账号；请单独保存在安全的位置。</p>
    <label>账号恢复码<textarea aria-label="账号恢复码" value={code} readOnly rows={3} spellCheck={false}/></label>
    <div className="account-inline-actions">
      <button type="button" className="secondary" onClick={async () => { try { await navigator.clipboard.writeText(code); setCopied(true); } catch { setCopied(false); } }}>{copied ? <Check size={15}/> : <Copy size={15}/>} {copied ? '已复制' : '复制恢复码'}</button>
      <button type="button" className="secondary" onClick={() => download(new Blob([`折页 Folio 账号恢复码\n用户名：${username}\n恢复码：${code}\n\n请妥善保管，不要分享给他人。使用后会生成新的恢复码。\n`], { type: 'text/plain;charset=utf-8' }), `Folio-${username}-恢复码.txt`)}><Download size={15}/> 下载保存</button>
    </div>
    <label className="account-check"><input type="checkbox" checked={saved} onChange={e => setSaved(e.target.checked)}/> 我已将恢复码保存在安全的位置</label>
    <button type="button" className="primary full" disabled={!saved} onClick={onContinue}>完成，开始创作 <ArrowRight size={17}/></button>
  </div>;
}

export default function AuthModal({ onClose, onAuthenticated }: { onClose: () => void; onAuthenticated: (user: AccountUser) => void }) {
  const [mode, setMode] = useState<'login' | 'register' | 'recover'>('login');
  const [username, setUsername] = useState(''), [name, setName] = useState(''), [password, setPassword] = useState(''), [recoveryInput, setRecoveryInput] = useState('');
  const [visible, setVisible] = useState(false), [busy, setBusy] = useState(false), [error, setError] = useState('');
  const [recovery, setRecovery] = useState<{ code: string; user: AccountUser } | null>(null);
  const changeMode = (next: typeof mode) => { setMode(next); setError(''); setPassword(''); setRecoveryInput(''); };
  async function submit(e: FormEvent) {
    e.preventDefault(); if (busy) return;
    setBusy(true); setError('');
    try {
      const body = mode === 'register' ? { username, name, password } : mode === 'recover' ? { username, recoveryCode: recoveryInput, password } : { username, password };
      const data = await api<{ user: AccountUser; recoveryCode?: string }>(`/api/auth/${mode}`, 'POST', body);
      setPassword(''); setRecoveryInput('');
      if (data.recoveryCode) setRecovery({ code: data.recoveryCode, user: data.user });
      else onAuthenticated(data.user);
    } catch (e) { setError((e as Error).message); }
    finally { setBusy(false); }
  }
  return <Modal title={recovery ? '保存你的账号恢复码' : mode === 'recover' ? '找回你的创作空间' : '欢迎来到折页'} onClose={() => { if (!busy && !recovery) onClose(); }}>
    {recovery ? <RecoveryNotice code={recovery.code} username={recovery.user.username} onContinue={() => onAuthenticated(recovery.user)}/> : <>
      {mode !== 'recover' ? <div className="account-tabs"><button className={mode === 'login' ? 'active' : ''} onClick={() => changeMode('login')}>登录</button><button className={mode === 'register' ? 'active' : ''} onClick={() => changeMode('register')}>创建账号</button></div> : <button className="text-button account-back" onClick={() => changeMode('login')}><ArrowLeft size={15}/> 返回登录</button>}
      <p className="modal-copy">{mode === 'register' ? '给照片一个家，也让更多人看见你的视角。创建属于你的折页账号。' : mode === 'recover' ? '输入用户名和注册时保存的恢复码，设置新密码。' : '用你的折页账号，继续整理光影、翻阅故事。'}</p>
      <form className="account-form" onSubmit={submit}>
        <label>用户名<input aria-label="用户名" autoComplete="username" value={username} onChange={e => setUsername(e.target.value.toLowerCase())} pattern="[a-z0-9_]{3,24}" minLength={3} maxLength={24} placeholder="3–24 位字母、数字或下划线" required autoFocus disabled={busy}/></label>
        {mode === 'register' && <label>昵称<input aria-label="昵称" autoComplete="nickname" value={name} onChange={e => setName(e.target.value)} maxLength={30} placeholder="你希望大家如何称呼你" required disabled={busy}/></label>}
        {mode === 'recover' && <label>账号恢复码<input aria-label="恢复码" autoComplete="off" value={recoveryInput} onChange={e => setRecoveryInput(e.target.value)} maxLength={100} placeholder="注册时保存的恢复码" required disabled={busy}/></label>}
        <label>{mode === 'recover' ? '新密码' : '密码'}<div className="account-password"><input aria-label={mode === 'recover' ? '新密码' : '密码'} type={visible ? 'text' : 'password'} autoComplete={mode === 'login' ? 'current-password' : 'new-password'} value={password} onChange={e => setPassword(e.target.value)} minLength={mode === 'login' ? 1 : 12} maxLength={128} placeholder={mode === 'login' ? '输入你的密码' : '至少 12 个字符，可使用一句易记的话'} required disabled={busy}/><button type="button" aria-label={visible ? '隐藏密码' : '显示密码'} onClick={() => setVisible(v => !v)}>{visible ? <EyeOff size={17}/> : <Eye size={17}/>}</button></div></label>
        {error && <p className="account-error" role="alert">{error}</p>}
        <button className="primary full" type="submit" disabled={busy}>{busy ? <Loader2 className="spin" size={17}/> : <ArrowRight size={17}/>} {busy ? '请稍候' : mode === 'register' ? '创建我的账号' : mode === 'recover' ? '重置密码并登录' : '登录折页'}</button>
      </form>
      {mode === 'login' ? <button className="text-button account-forgot" onClick={() => changeMode('recover')}>忘记密码？使用恢复码找回</button> : <p className="fine-print">{mode === 'register' ? '注册后请保存一次性恢复码。你的作品默认私密，发布到社区由你决定。' : '恢复成功后，原恢复码和旧设备登录会失效。请保存新的恢复码。'}</p>}
    </>}
  </Modal>;
}
