import { useCallback, useEffect, useMemo, useState } from 'react';
import { adminService, getAdminErrorMessage, type AdminRewardRankingRow } from '../../services/adminService';

const formatNumber = (value: number) => new Intl.NumberFormat('vi-VN').format(value || 0);

export default function RewardsRanking() {
  const [rows, setRows] = useState<AdminRewardRankingRow[]>([]);
  const [summary, setSummary] = useState({ total_users: 0, total_stars: 0, total_coins: 0, total_badges: 0 });
  const [loading, setLoading] = useState(true);
  const [message, setMessage] = useState('');
  const [searchTerm, setSearchTerm] = useState('');
  const [ageFilter, setAgeFilter] = useState('ALL');
  const [sortBy, setSortBy] = useState('stars');
  const [editingUser, setEditingUser] = useState<AdminRewardRankingRow | null>(null);
  const [rewardForm, setRewardForm] = useState({ total_stars: '0', total_coins: '0', current_streak: '0' });
  const [saving, setSaving] = useState(false);

  const loadRanking = useCallback(async () => {
    setLoading(true);
    try {
      const data = await adminService.getRewardsRanking({ age: ageFilter, sort: sortBy });
      setRows(data.users);
      setSummary(data.summary);
    } catch (error) {
      setMessage(getAdminErrorMessage(error, 'Không thể tải ranking và phần thưởng.'));
    } finally {
      setLoading(false);
    }
  }, [ageFilter, sortBy]);

  useEffect(() => {
    void loadRanking();
  }, [loadRanking]);

  const filteredRows = useMemo(() => {
    const keyword = searchTerm.trim().toLocaleLowerCase();
    if (!keyword) return rows;
    return rows.filter((user) => [user.username, user.display_name, user.email, user.age_group]
      .some((value) => String(value || '').toLocaleLowerCase().includes(keyword)));
  }, [rows, searchTerm]);

  const openEdit = (user: AdminRewardRankingRow) => {
    setEditingUser(user);
    setRewardForm({
      total_stars: String(user.total_stars),
      total_coins: String(user.total_coins),
      current_streak: String(user.current_streak)
    });
    setMessage('');
  };

  const saveRewards = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!editingUser) return;

    const totalStars = Number(rewardForm.total_stars);
    const totalCoins = Number(rewardForm.total_coins);
    const currentStreak = Number(rewardForm.current_streak);
    if (![totalStars, totalCoins, currentStreak].every((value) => Number.isInteger(value) && value >= 0)) {
      setMessage('Vui lòng nhập số nguyên không âm cho phần thưởng và chuỗi ngày học.');
      return;
    }

    setSaving(true);
    try {
      await adminService.updateUserRewards(editingUser.id, {
        total_stars: totalStars,
        total_coins: totalCoins,
        current_streak: currentStreak
      });
      setEditingUser(null);
      setMessage('✅ Đã cập nhật phần thưởng User và đồng bộ lại ranking.');
      await loadRanking();
    } catch (error) {
      setMessage(getAdminErrorMessage(error, 'Không thể cập nhật phần thưởng User.'));
    } finally {
      setSaving(false);
    }
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '24px' }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', flexWrap: 'wrap', gap: '16px' }}>
        <div>
          <h1 style={{ fontSize: '26px', color: '#0F172A', margin: 0, fontWeight: 800 }}>🏆 Ranking & Phần thưởng</h1>
          <p style={{ color: '#64748B', margin: '8px 0 0', fontSize: '14px' }}>Theo dõi thứ hạng, sao, xu, huy hiệu và tiến độ của các User.</p>
        </div>
        <button type="button" onClick={() => void loadRanking()} style={{ border: '1px solid #BAE6FD', borderRadius: '12px', padding: '11px 16px', background: '#F0F9FF', color: '#0369A1', fontWeight: 800, cursor: 'pointer' }}>
          ↻ Làm mới dữ liệu
        </button>
      </div>

      {message && (
        <div style={{ padding: '14px 18px', borderRadius: '12px', background: message.startsWith('✅') ? '#F0FDF4' : '#FEF2F2', color: message.startsWith('✅') ? '#166534' : '#991B1B', fontWeight: 700 }}>
          {message}
        </div>
      )}

      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(190px, 1fr))', gap: '14px' }}>
        {[
          { label: 'Tổng User', value: summary.total_users, icon: '👥', color: '#EFF6FF', text: '#1D4ED8' },
          { label: 'Tổng sao', value: summary.total_stars, icon: '⭐', color: '#FFFBEB', text: '#B45309' },
          { label: 'Tổng xu', value: summary.total_coins, icon: '🪙', color: '#ECFDF5', text: '#047857' },
          { label: 'Huy hiệu đã trao', value: summary.total_badges, icon: '🎖️', color: '#F5F3FF', text: '#6D28D9' }
        ].map((card) => (
          <div key={card.label} style={{ background: card.color, border: '1px solid #E2E8F0', borderRadius: '16px', padding: '18px' }}>
            <div style={{ color: card.text, fontWeight: 800, fontSize: '13px' }}>{card.icon} {card.label}</div>
            <div style={{ marginTop: '8px', color: '#0F172A', fontSize: '28px', fontWeight: 800 }}>{formatNumber(card.value)}</div>
          </div>
        ))}
      </div>

      <div style={{ display: 'flex', alignItems: 'center', gap: '12px', flexWrap: 'wrap' }}>
        <div style={{ position: 'relative', flex: '1 1 320px' }}>
          <span aria-hidden="true" style={{ position: 'absolute', left: '14px', top: '50%', transform: 'translateY(-50%)', fontSize: '18px' }}>🔎</span>
          <input
            type="search"
            value={searchTerm}
            onChange={(event) => setSearchTerm(event.target.value)}
            placeholder="Tìm User theo tên, username hoặc email..."
            aria-label="Tìm User trong ranking"
            style={{ width: '100%', boxSizing: 'border-box', padding: '13px 42px', borderRadius: '14px', border: '2px solid #BFDBFE', background: '#FFFFFF', color: '#0F172A', fontSize: '15px', outline: 'none' }}
          />
        </div>
        <select value={ageFilter} onChange={(event) => setAgeFilter(event.target.value)} aria-label="Lọc theo độ tuổi" style={{ padding: '13px 14px', borderRadius: '12px', border: '1px solid #CBD5E1', background: '#FFFFFF', color: '#334155', fontWeight: 700 }}>
          <option value="ALL">Tất cả độ tuổi</option>
          {['3', '4', '5', '6', '7', '8'].map((age) => <option key={age} value={age}>Bé {age} tuổi</option>)}
        </select>
        <select value={sortBy} onChange={(event) => setSortBy(event.target.value)} aria-label="Sắp xếp ranking" style={{ padding: '13px 14px', borderRadius: '12px', border: '1px solid #CBD5E1', background: '#FFFFFF', color: '#334155', fontWeight: 700 }}>
          <option value="stars">Xếp theo sao</option>
          <option value="coins">Xếp theo xu</option>
          <option value="streak">Xếp theo chuỗi ngày</option>
          <option value="lessons">Xếp theo bài hoàn thành</option>
          <option value="badges">Xếp theo huy hiệu</option>
          <option value="newest">User mới nhất</option>
        </select>
      </div>

      {loading ? (
        <div style={{ padding: '48px', textAlign: 'center', background: '#FFFFFF', borderRadius: '16px', color: '#64748B', fontWeight: 700 }}>Đang tải ranking từ API...</div>
      ) : (
        <div style={{ background: '#FFFFFF', borderRadius: '16px', border: '1px solid #E2E8F0', overflowX: 'auto' }}>
          <div style={{ padding: '18px 20px', borderBottom: '1px solid #E2E8F0', color: '#0F172A', fontWeight: 800 }}>{filteredRows.length}/{rows.length} User trong bảng xếp hạng</div>
          <table style={{ width: '100%', borderCollapse: 'collapse', minWidth: '920px' }}>
            <thead>
              <tr style={{ background: '#F8FAFC' }}>
                {['Hạng', 'User', 'Độ tuổi', '⭐ Sao', '🪙 Xu', '🔥 Chuỗi', 'Bài học', 'Huy hiệu', 'Thao tác'].map((heading) => <th key={heading} style={{ padding: '13px 16px', color: '#475569', fontSize: '13px', textAlign: 'left', whiteSpace: 'nowrap' }}>{heading}</th>)}
              </tr>
            </thead>
            <tbody>
              {filteredRows.map((user) => (
                <tr key={user.id} style={{ borderTop: '1px solid #F1F5F9' }}>
                  <td style={{ padding: '15px 16px', fontWeight: 800, color: user.rank <= 3 ? '#B45309' : '#64748B' }}>#{user.rank}</td>
                  <td style={{ padding: '15px 16px' }}>
                    <div style={{ fontWeight: 800, color: '#0F172A' }}>{user.display_name || user.username}</div>
                    <div style={{ color: '#94A3B8', fontSize: '12px', marginTop: '3px' }}>@{user.username}</div>
                  </td>
                  <td style={{ padding: '15px 16px', color: '#475569', fontWeight: 700 }}>{user.age_group ? `${user.age_group} tuổi` : '—'}</td>
                  <td style={{ padding: '15px 16px', color: '#B45309', fontWeight: 800 }}>{formatNumber(user.total_stars)}</td>
                  <td style={{ padding: '15px 16px', color: '#047857', fontWeight: 800 }}>{formatNumber(user.total_coins)}</td>
                  <td style={{ padding: '15px 16px', color: '#DC2626', fontWeight: 800 }}>{formatNumber(user.current_streak)}</td>
                  <td style={{ padding: '15px 16px', color: '#1D4ED8', fontWeight: 700 }}>{formatNumber(user.completed_lessons)}</td>
                  <td style={{ padding: '15px 16px', color: '#6D28D9', fontWeight: 700 }}>{formatNumber(user.badge_count)}</td>
                  <td style={{ padding: '15px 16px' }}>
                    <button type="button" onClick={() => openEdit(user)} style={{ border: '1px solid #BAE6FD', borderRadius: '9px', padding: '8px 12px', background: '#F0F9FF', color: '#0369A1', fontWeight: 800, cursor: 'pointer', whiteSpace: 'nowrap' }}>✏️ Sửa thưởng</button>
                  </td>
                </tr>
              ))}
              {filteredRows.length === 0 && <tr><td colSpan={9} style={{ padding: '42px', textAlign: 'center', color: '#94A3B8' }}>Không có User phù hợp.</td></tr>}
            </tbody>
          </table>
        </div>
      )}

      {editingUser && (
        <div style={{ position: 'fixed', inset: 0, background: 'rgba(15, 23, 42, 0.58)', display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 100, padding: '20px' }}>
          <form onSubmit={saveRewards} style={{ width: '100%', maxWidth: '460px', background: '#FFFFFF', borderRadius: '20px', padding: '24px', boxShadow: '0 20px 45px rgba(15, 23, 42, 0.2)' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: '12px' }}>
              <div>
                <h2 style={{ margin: 0, color: '#0F172A', fontSize: '21px' }}>Quản lý phần thưởng</h2>
                <p style={{ margin: '6px 0 0', color: '#64748B', fontSize: '13px' }}>{editingUser.display_name} · @{editingUser.username}</p>
              </div>
              <button type="button" onClick={() => setEditingUser(null)} style={{ border: 'none', background: 'transparent', color: '#64748B', fontSize: '24px', cursor: 'pointer' }}>×</button>
            </div>
            <div style={{ display: 'grid', gap: '14px', marginTop: '22px' }}>
              {[
                { key: 'total_stars', label: 'Tổng sao' },
                { key: 'total_coins', label: 'Tổng xu' },
                { key: 'current_streak', label: 'Chuỗi ngày học' }
              ].map((field) => (
                <label key={field.key} style={{ display: 'grid', gap: '6px', color: '#334155', fontWeight: 800, fontSize: '13px' }}>
                  {field.label}
                  <input type="number" min="0" step="1" value={rewardForm[field.key as keyof typeof rewardForm]} onChange={(event) => setRewardForm((previous) => ({ ...previous, [field.key]: event.target.value }))} style={{ padding: '11px 12px', border: '1px solid #CBD5E1', borderRadius: '10px', fontSize: '15px' }} />
                </label>
              ))}
            </div>
            <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '10px', marginTop: '24px' }}>
              <button type="button" onClick={() => setEditingUser(null)} style={{ padding: '10px 16px', border: '1px solid #CBD5E1', borderRadius: '10px', background: '#FFFFFF', color: '#475569', fontWeight: 800, cursor: 'pointer' }}>Hủy</button>
              <button type="submit" disabled={saving} style={{ padding: '10px 16px', border: 'none', borderRadius: '10px', background: '#0284C7', color: '#FFFFFF', fontWeight: 800, cursor: saving ? 'wait' : 'pointer' }}>{saving ? 'Đang lưu...' : 'Lưu phần thưởng'}</button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
