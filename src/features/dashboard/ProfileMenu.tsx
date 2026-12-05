import { useEffect, useRef, useState } from 'react';
import { updateCurrentUserProfile, type AuthUser } from '@/services/apiClient';
import { iconButtonClass } from '@/styles/theme';

interface ProfileMenuProps {
  user: AuthUser;
  lang: 'ms' | 'en';
  isLight: boolean;
  onUserUpdated: (user: AuthUser) => void;
  onOpenPassport: () => void;
}

export default function ProfileMenu({
  user,
  lang,
  isLight,
  onUserUpdated,
  onOpenPassport,
}: ProfileMenuProps) {
  const [profileOpen, setProfileOpen] = useState(false);
  const [editName, setEditName] = useState(user.display_name || '');
  const [editOccupation, setEditOccupation] = useState(user.occupation || '');
  const [savingProfile, setSavingProfile] = useState(false);
  const [profileFeedback, setProfileFeedback] = useState<{ ok: boolean; text: string } | null>(null);
  const profileRef = useRef<HTMLDivElement | null>(null);

  const iconBtnClass = iconButtonClass(isLight);
  const initials = (user.display_name || user.email || 'J').slice(0, 1).toUpperCase();

  useEffect(() => {
    const closeOutside = (e: MouseEvent) => {
      if (profileRef.current && !profileRef.current.contains(e.target as Node)) {
        setProfileOpen(false);
      }
    };
    document.addEventListener('mousedown', closeOutside);
    return () => document.removeEventListener('mousedown', closeOutside);
  }, []);

  useEffect(() => {
    setEditName(user.display_name || '');
    setEditOccupation(user.occupation || '');
  }, [user]);

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editName.trim()) return;
    setSavingProfile(true);
    setProfileFeedback(null);
    try {
      const updated = await updateCurrentUserProfile({
        display_name: editName.trim(),
        occupation: editOccupation.trim(),
      });
      onUserUpdated(updated);
      setProfileFeedback({
        ok: true,
        text: lang === 'ms' ? 'Profil berjaya disimpan!' : 'Profile saved!',
      });
      setTimeout(() => {
        setProfileOpen(false);
        setProfileFeedback(null);
      }, 1100);
    } catch (err) {
      const raw = err instanceof Error ? err.message : '';
      setProfileFeedback({
        ok: false,
        text: raw.toLowerCase().includes('fetch')
          ? lang === 'ms'
            ? 'Pelayan profil tidak dapat dihubungi.'
            : 'Profile server unreachable.'
          : lang === 'ms'
          ? 'Gagal menyimpan profil.'
          : 'Failed to save profile.',
      });
    } finally {
      setSavingProfile(false);
    }
  };

  return (
    <div ref={profileRef} className="relative">
      <button
        type="button"
        onClick={() => {
          setProfileFeedback(null);
          setProfileOpen((p) => !p);
        }}
        className={`h-8 flex items-center gap-2 pl-1.5 pr-2.5 rounded-full border transition-colors ${iconBtnClass}`}
      >
        {user.avatar_url ? (
          <img
            src={user.avatar_url}
            alt={user.display_name || 'Profile'}
            referrerPolicy="no-referrer"
            className="w-5 h-5 rounded-full object-cover"
          />
        ) : (
          <span className="w-5 h-5 rounded-full bg-emerald-500/20 text-emerald-500 text-[10px] font-bold flex items-center justify-center">
            {initials}
          </span>
        )}
        <span className="hidden sm:inline-block text-xs font-medium max-w-[140px] truncate">
          {user.display_name || user.email}
        </span>
      </button>

      {profileOpen && (
        <form
          onSubmit={(e) => void handleSaveProfile(e)}
          className={`fixed left-4 right-4 top-16 sm:absolute sm:left-auto sm:right-0 sm:top-auto sm:mt-2 sm:w-72 rounded-2xl border p-4 shadow-2xl z-50 space-y-3 animate-fade-in ${
            isLight
              ? 'bg-white border-slate-200 text-slate-900'
              : 'bg-[#141A18] border-white/15 text-zinc-100'
          }`}
        >
          <button
            type="button"
            onClick={() => {
              setProfileOpen(false);
              onOpenPassport();
            }}
            title={lang === 'ms' ? 'Buka Kad Streak Subuh' : 'Open Subuh Streak Card'}
            className={`w-full flex items-center gap-3 pb-2.5 border-b text-left rounded-lg p-1 -m-1 transition-colors ${
              isLight
                ? 'border-slate-200 hover:bg-slate-50'
                : 'border-white/10 hover:bg-white/[0.04]'
            }`}
          >
            {user.avatar_url ? (
              <img
                src={user.avatar_url}
                alt={user.display_name || 'Profile'}
                referrerPolicy="no-referrer"
                className="w-10 h-10 rounded-full object-cover shrink-0"
              />
            ) : (
              <span className="w-10 h-10 rounded-full bg-emerald-500/20 text-emerald-500 font-bold flex items-center justify-center shrink-0">
                {initials}
              </span>
            )}
            <div className="min-w-0 flex-1">
              <p className="text-xs font-bold truncate">{user.display_name}</p>
              <p className="text-[11px] opacity-60 truncate">{user.email}</p>
            </div>
          </button>

          <div className="space-y-2">
            <label className="block">
              <span className="text-[10px] font-semibold opacity-65">
                {lang === 'ms' ? 'Nama Paparan' : 'Display Name'}
              </span>
              <input
                type="text"
                value={editName}
                onChange={(e) => setEditName(e.target.value)}
                required
                className={`mt-1 w-full rounded-lg border px-2.5 py-1.5 text-xs outline-none ${
                  isLight
                    ? 'bg-slate-50 border-slate-200 text-slate-900'
                    : 'bg-[#090C0B] border-white/10 text-zinc-100'
                }`}
              />
            </label>
            <label className="block">
              <span className="text-[10px] font-semibold opacity-65">
                {lang === 'ms' ? 'Pekerjaan / Status' : 'Occupation'}
              </span>
              <input
                type="text"
                value={editOccupation}
                onChange={(e) => setEditOccupation(e.target.value)}
                placeholder={lang === 'ms' ? 'cth. Pelajar / Jurutera' : 'e.g. Student'}
                className={`mt-1 w-full rounded-lg border px-2.5 py-1.5 text-xs outline-none ${
                  isLight
                    ? 'bg-slate-50 border-slate-200 text-slate-900'
                    : 'bg-[#090C0B] border-white/10 text-zinc-100'
                }`}
              />
            </label>
          </div>

          {profileFeedback && (
            <p
              className={`text-[11px] font-semibold px-2.5 py-1.5 rounded-lg ${
                profileFeedback.ok
                  ? 'bg-emerald-500/15 text-emerald-400'
                  : 'bg-amber-500/15 text-amber-400'
              }`}
            >
              {profileFeedback.text}
            </p>
          )}

          <button
            type="submit"
            disabled={savingProfile}
            className="w-full py-1.5 rounded-lg bg-emerald-500 hover:bg-emerald-400 text-zinc-950 text-xs font-bold transition-colors"
          >
            {savingProfile ? '...' : lang === 'ms' ? 'Simpan Profil' : 'Save Profile'}
          </button>
        </form>
      )}
    </div>
  );
}
