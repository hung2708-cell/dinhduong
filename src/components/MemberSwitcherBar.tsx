import { useState } from 'react';
import { LogOut, Plus, ShieldCheck, Users, X } from 'lucide-react';
import type {
  ActivityLevel,
  Gender,
  GoalType,
  OwnerAccount,
  TrackedMember,
  UserProfile,
} from '../types/nutrition';
import {
  ACTIVITY_LABELS,
  calculateAgeFromBirthDate,
  getTodayISO,
  GOAL_LABELS,
} from '../utils/calculations';

interface MemberSwitcherBarProps {
  ownerAccount: OwnerAccount;
  members: TrackedMember[];
  activeMemberId: string;
  onSelectMember: (id: string) => void;
  onAddMember: (input: { name: string; role: string; profile: UserProfile }) => void;
  onLogout: () => void;
}

export function MemberSwitcherBar({
  ownerAccount,
  members,
  activeMemberId,
  onSelectMember,
  onAddMember,
  onLogout,
}: MemberSwitcherBarProps) {
  const [showAddModal, setShowAddModal] = useState(false);

  const [name, setName] = useState('');
  const [role, setRole] = useState('Thành viên theo dõi');
  const [birthDate, setBirthDate] = useState('');
  const [ageText, setAgeText] = useState('28');
  const [gender, setGender] = useState<Gender>('female');
  const [heightText, setHeightText] = useState('162');
  const [weightText, setWeightText] = useState('56');
  const [targetWeightText, setTargetWeightText] = useState('52');
  const [activityLevel, setActivityLevel] = useState<ActivityLevel>('light');
  const [goal, setGoal] = useState<GoalType>('lose');

  const handleCreate = (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return;
    const ageNum = birthDate
      ? calculateAgeFromBirthDate(birthDate, Number(ageText) || 28)
      : Math.max(10, Number(ageText) || 28);
    onAddMember({
      name: name.trim(),
      role: role.trim() || 'Thành viên theo dõi',
      profile: {
        name: name.trim(),
        age: ageNum,
        birthDate: birthDate || undefined,
        gender,
        heightCm: Math.max(100, Number(heightText) || 162),
        weightKg: Math.max(25, Number(weightText) || 56),
        targetWeightKg: Math.max(25, Number(targetWeightText) || 52),
        activityLevel,
        goal,
        onboardingCompleted: true,
      },
    });
    setName('');
    setBirthDate('');
    setShowAddModal(false);
  };

  return (
    <>
      <div className="glass-card rounded-3xl p-3 mb-4 space-y-2.5">
        {/* Owner header row */}
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2 min-w-0">
            {ownerAccount.avatarUrl ? (
              <img
                src={ownerAccount.avatarUrl}
                alt={ownerAccount.name}
                className="h-7 w-7 rounded-full object-cover border border-emerald-200 shrink-0"
              />
            ) : (
              <div className="flex h-7 w-7 items-center justify-center rounded-full bg-emerald-500 text-white shrink-0">
                <ShieldCheck className="h-4 w-4" />
              </div>
            )}
            <div className="min-w-0">
              <p className="truncate text-xs font-extrabold text-slate-800">
                Chính chủ: {ownerAccount.name}
              </p>
              <p className="truncate text-[10px] text-slate-500">
                Đang theo dõi {members.length} hồ sơ
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onLogout}
            className="flex items-center gap-1 rounded-xl bg-slate-100 px-2.5 py-1.5 text-[11px] font-bold text-slate-600 hover:bg-rose-50 hover:text-rose-600 transition shrink-0"
            title="Đăng xuất tài khoản Chính chủ"
          >
            <LogOut className="h-3 w-3" />
            Thoát
          </button>
        </div>

        {/* Horizontal member pills */}
        <div className="flex items-center gap-1.5 overflow-x-auto pb-0.5">
          <Users className="h-3.5 w-3.5 text-emerald-600 shrink-0 mr-0.5" />
          {members.map((m) => {
            const active = m.id === activeMemberId;
            return (
              <button
                key={m.id}
                type="button"
                onClick={() => onSelectMember(m.id)}
                className={`flex items-center gap-1.5 rounded-2xl px-3 py-1.5 text-xs font-bold whitespace-nowrap transition shrink-0 ${
                  active
                    ? 'bg-gradient-to-r from-[#34D399] to-[#10B981] text-white shadow-xs'
                    : 'bg-white/90 text-slate-700 border border-slate-200 hover:border-emerald-300'
                }`}
              >
                <span
                  className={`inline-block h-2 w-2 rounded-full ${
                    active ? 'bg-white' : 'bg-emerald-400'
                  }`}
                />
                <span>{m.name}</span>
                <span className={`text-[10px] ${active ? 'text-emerald-100' : 'text-slate-400'}`}>
                  ({m.role})
                </span>
              </button>
            );
          })}

          <button
            type="button"
            onClick={() => setShowAddModal(true)}
            className="flex items-center gap-1 rounded-2xl border border-dashed border-emerald-400 bg-emerald-50/70 px-3 py-1.5 text-xs font-bold text-emerald-700 hover:bg-emerald-100 whitespace-nowrap shrink-0 transition"
          >
            <Plus className="h-3.5 w-3.5" />
            Thêm thành viên
          </button>
        </div>
      </div>

      {/* Add Member Modal */}
      {showAddModal && (
        <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-slate-900/50 backdrop-blur-sm p-0 sm:p-4">
          <form
            onSubmit={handleCreate}
            className="glass-card w-full max-w-md rounded-t-3xl sm:rounded-3xl p-5 max-h-[90vh] overflow-y-auto space-y-3.5"
          >
            <div className="flex items-center justify-between">
              <div>
                <h3 className="text-base font-extrabold text-slate-800">
                  Thêm thành viên cần theo dõi
                </h3>
                <p className="text-[11px] text-slate-500">
                  Tạo hồ sơ riêng để kiểm tra Calo, nước & cân nặng hàng ngày
                </p>
              </div>
              <button
                type="button"
                onClick={() => setShowAddModal(false)}
                className="rounded-full p-1 text-slate-400 hover:bg-slate-100"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="grid grid-cols-2 gap-2.5">
              <div>
                <label className="text-[11px] font-semibold text-slate-600">Tên thành viên *</label>
                <input
                  type="text"
                  required
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="Vd: Lan Anh"
                  className="mt-1 w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs outline-none focus:border-emerald-500"
                />
              </div>
              <div>
                <label className="text-[11px] font-semibold text-slate-600">Vai trò / Nhóm</label>
                <input
                  type="text"
                  value={role}
                  onChange={(e) => setRole(e.target.value)}
                  placeholder="Vd: Gia đình, Khách hàng"
                  className="mt-1 w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs outline-none focus:border-emerald-500"
                />
              </div>
              <div>
                <label className="text-[11px] font-semibold text-slate-600">Ngày sinh</label>
                <input
                  type="date"
                  max={getTodayISO()}
                  value={birthDate}
                  onChange={(e) => {
                    const bd = e.target.value;
                    setBirthDate(bd);
                    if (bd) {
                      setAgeText(String(calculateAgeFromBirthDate(bd, 28)));
                    }
                  }}
                  className="mt-1 w-full rounded-xl border border-slate-200 bg-white px-2.5 py-2 text-xs outline-none focus:border-emerald-500"
                />
              </div>
              <div>
                <label className="text-[11px] font-semibold text-slate-600">
                  Tuổi {birthDate ? '(Tự động)' : ''}
                </label>
                <input
                  type="number"
                  inputMode="numeric"
                  value={ageText}
                  onChange={(e) => {
                    setBirthDate('');
                    setAgeText(e.target.value);
                  }}
                  className="mt-1 w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs outline-none focus:border-emerald-500"
                />
              </div>
              <div>
                <label className="text-[11px] font-semibold text-slate-600">Giới tính</label>
                <select
                  value={gender}
                  onChange={(e) => setGender(e.target.value as Gender)}
                  className="mt-1 w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs outline-none focus:border-emerald-500"
                >
                  <option value="female">Nữ</option>
                  <option value="male">Nam</option>
                </select>
              </div>
              <div>
                <label className="text-[11px] font-semibold text-slate-600">Chiều cao (cm)</label>
                <input
                  type="number"
                  inputMode="decimal"
                  value={heightText}
                  onChange={(e) => setHeightText(e.target.value)}
                  className="mt-1 w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs outline-none focus:border-emerald-500"
                />
              </div>
              <div>
                <label className="text-[11px] font-semibold text-slate-600">Cân nặng (kg)</label>
                <input
                  type="number"
                  inputMode="decimal"
                  step="0.1"
                  value={weightText}
                  onChange={(e) => setWeightText(e.target.value)}
                  className="mt-1 w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs outline-none focus:border-emerald-500"
                />
              </div>
              <div>
                <label className="text-[11px] font-semibold text-slate-600">Mục tiêu (kg)</label>
                <input
                  type="number"
                  inputMode="decimal"
                  step="0.1"
                  value={targetWeightText}
                  onChange={(e) => setTargetWeightText(e.target.value)}
                  className="mt-1 w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs outline-none focus:border-emerald-500"
                />
              </div>
              <div className="col-span-2">
                <label className="text-[11px] font-semibold text-slate-600">Vận động</label>
                <select
                  value={activityLevel}
                  onChange={(e) => setActivityLevel(e.target.value as ActivityLevel)}
                  className="mt-1 w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs outline-none focus:border-emerald-500"
                >
                  {(Object.keys(ACTIVITY_LABELS) as ActivityLevel[]).map((lvl) => (
                    <option key={lvl} value={lvl}>
                      {ACTIVITY_LABELS[lvl].label}
                    </option>
                  ))}
                </select>
              </div>
              <div className="col-span-2">
                <label className="text-[11px] font-semibold text-slate-600">Mục tiêu dinh dưỡng</label>
                <div className="mt-1 grid grid-cols-3 gap-1.5">
                  {(Object.keys(GOAL_LABELS) as GoalType[]).map((g) => (
                    <button
                      key={g}
                      type="button"
                      onClick={() => setGoal(g)}
                      className={`rounded-xl py-2 text-xs font-bold border ${
                        goal === g
                          ? 'bg-emerald-500 text-white border-emerald-500'
                          : 'bg-white text-slate-600 border-slate-200'
                      }`}
                    >
                      {GOAL_LABELS[g].label}
                    </button>
                  ))}
                </div>
              </div>
            </div>

            <button
              type="submit"
              className="w-full rounded-2xl bg-gradient-to-r from-[#34D399] to-[#10B981] py-3 text-sm font-bold text-white shadow-md hover:opacity-95 transition"
            >
              Tạo hồ sơ & Chuyển sang theo dõi
            </button>
          </form>
        </div>
      )}
    </>
  );
}
