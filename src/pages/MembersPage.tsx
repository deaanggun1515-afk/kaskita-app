import React, { useMemo, useState } from 'react';
import { Edit2, Plus, Search, Trash2, UserCheck, UserX } from 'lucide-react';
import { Member, MemberStatus } from '../types';
import { ActionResult } from '../store/useKasKitaStore';
import { Modal } from '../components/ui/Modal';
import { ConfirmDialog } from '../components/ui/ConfirmDialog';

interface MembersPageProps {
  members: Member[];
  onAddMember: (input: {
    memberNumber: string;
    fullName: string;
    division: string;
    phone: string;
    status: MemberStatus;
  }) => ActionResult;
  onUpdateMember: (
    memberId: string,
    input: {
      memberNumber: string;
      fullName: string;
      division: string;
      phone: string;
      status: MemberStatus;
    }
  ) => ActionResult;
  onDeleteMember: (memberId: string) => ActionResult;
}

export const MembersPage: React.FC<MembersPageProps> = ({
  members,
  onAddMember,
  onUpdateMember,
  onDeleteMember,
}) => {
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<'semua' | MemberStatus>('semua');

  const [formOpen, setFormOpen] = useState(false);
  const [editingMember, setEditingMember] = useState<Member | null>(null);
  const [memberNumber, setMemberNumber] = useState('');
  const [fullName, setFullName] = useState('');
  const [division, setDivision] = useState('');
  const [phone, setPhone] = useState('');
  const [status, setStatus] = useState<MemberStatus>('aktif');
  const [formError, setFormError] = useState('');

  const [deleteTarget, setDeleteTarget] = useState<Member | null>(null);

  const suggestedNextNumber = useMemo(() => {
    const nextIdx = members.length + 1;
    return String(nextIdx).padStart(3, '0');
  }, [members.length]);

  const filteredMembers = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return members.filter((m) => {
      const matchesStatus = statusFilter === 'semua' || m.status === statusFilter;
      const matchesQuery =
        !q ||
        m.fullName.toLowerCase().includes(q) ||
        m.memberNumber.toLowerCase().includes(q) ||
        m.division.toLowerCase().includes(q);
      return matchesStatus && matchesQuery;
    });
  }, [members, searchQuery, statusFilter]);

  const activeCount = useMemo(
    () => members.filter((m) => m.status === 'aktif').length,
    [members]
  );

  const openAddModal = () => {
    setEditingMember(null);
    setMemberNumber(suggestedNextNumber);
    setFullName('');
    setDivision('');
    setPhone('');
    setStatus('aktif');
    setFormError('');
    setFormOpen(true);
  };

  const openEditModal = (m: Member) => {
    setEditingMember(m);
    setMemberNumber(m.memberNumber);
    setFullName(m.fullName);
    setDivision(m.division === '-' ? '' : m.division);
    setPhone(m.phone);
    setStatus(m.status);
    setFormError('');
    setFormOpen(true);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setFormError('');
    const payload = { memberNumber, fullName, division, phone, status };
    const result = editingMember
      ? onUpdateMember(editingMember.id, payload)
      : onAddMember(payload);

    if (!result.ok) {
      setFormError(result.error ?? 'Gagal menyimpan data anggota.');
      return;
    }
    setFormOpen(false);
  };

  const handleConfirmDelete = () => {
    if (!deleteTarget) return;
    onDeleteMember(deleteTarget.id);
    setDeleteTarget(null);
  };

  return (
    <div className="space-y-6">
      {/* Top Action & Summary Bar */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2 className="text-xl font-bold text-slate-900">Daftar Anggota</h2>
          <p className="mt-0.5 text-sm text-slate-500">
            Total {members.length} anggota · {activeCount} aktif · {members.length - activeCount} tidak aktif
          </p>
        </div>
        <button
          type="button"
          onClick={openAddModal}
          className="inline-flex min-h-[42px] items-center justify-center gap-2 rounded-lg bg-[#0F294A] px-4 py-2 text-sm font-semibold text-white transition-colors hover:bg-[#163A66] whitespace-nowrap shrink-0"
        >
          <Plus className="h-4 w-4" />
          Tambah Anggota Baru
        </button>
      </div>

      {/* Filter & Search Bar */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between rounded-xl border border-slate-200 bg-white p-4">
        <div className="relative flex-1 max-w-md">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
          <input
            type="search"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Cari nama, nomor anggota, atau kelas/bagian..."
            className="w-full min-h-[40px] rounded-lg border border-slate-300 bg-white pl-9 pr-3 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:border-[#0F294A] focus:outline-none"
          />
        </div>

        <div className="flex items-center gap-1 rounded-lg bg-slate-100 p-1 self-start sm:self-auto">
          {(
            [
              { key: 'semua', label: 'Semua' },
              { key: 'aktif', label: 'Aktif' },
              { key: 'tidak_aktif', label: 'Tidak Aktif' },
            ] as const
          ).map((tab) => (
            <button
              key={tab.key}
              type="button"
              onClick={() => setStatusFilter(tab.key)}
              className={`min-h-[34px] rounded-md px-3 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap ${
                statusFilter === tab.key
                  ? 'bg-white text-[#0F294A] shadow-sm'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>
      </div>

      {/* Members Table */}
      <div className="rounded-xl border border-slate-200 bg-white overflow-hidden">
        {members.length === 0 ? (
          <div className="px-6 py-12 text-center">
            <p className="text-base font-semibold text-slate-800">Belum ada anggota terdaftar</p>
            <p className="mt-1 text-sm text-slate-500">
              Mulai tambahkan anggota kelas atau organisasi agar dapat mencatat pembayaran iuran rutin.
            </p>
            <button
              type="button"
              onClick={openAddModal}
              className="mt-5 inline-flex min-h-[42px] items-center gap-2 rounded-lg bg-[#16A34A] px-4 py-2 text-sm font-semibold text-white hover:bg-[#15803D]"
            >
              <Plus className="h-4 w-4" />
              Tambah Anggota Pertama
            </button>
          </div>
        ) : filteredMembers.length === 0 ? (
          <div className="px-6 py-10 text-center text-sm text-slate-500">
            Tidak ada anggota yang cocok dengan pencarian &ldquo;{searchQuery}&rdquo;.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50 text-xs font-semibold text-slate-600">
                  <th className="py-3 px-4 w-28">No. Anggota</th>
                  <th className="py-3 px-4">Nama Lengkap</th>
                  <th className="py-3 px-4">Kelas / Bagian</th>
                  <th className="py-3 px-4">Nomor Kontak</th>
                  <th className="py-3 px-4">Status</th>
                  <th className="py-3 px-4 text-right">Aksi</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-sm">
                {filteredMembers.map((member) => (
                  <tr key={member.id} className="hover:bg-slate-50/80 transition-colors">
                    <td className="py-3 px-4 font-mono-num font-medium text-slate-700">
                      {member.memberNumber}
                    </td>
                    <td className="py-3 px-4 font-semibold text-slate-900">{member.fullName}</td>
                    <td className="py-3 px-4 text-slate-600">{member.division}</td>
                    <td className="py-3 px-4 font-mono-num text-slate-600">
                      {member.phone || '-'}
                    </td>
                    <td className="py-3 px-4">
                      {member.status === 'aktif' ? (
                        <span className="inline-flex items-center gap-1.5 font-semibold text-[#15803D] whitespace-nowrap">
                          <UserCheck className="h-4 w-4" />
                          Aktif
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1.5 font-medium text-slate-500 whitespace-nowrap">
                          <UserX className="h-4 w-4" />
                          Tidak Aktif
                        </span>
                      )}
                    </td>
                    <td className="py-3 px-4 text-right">
                      <div className="inline-flex items-center justify-end gap-2">
                        <button
                          type="button"
                          onClick={() => openEditModal(member)}
                          className="inline-flex min-h-[34px] items-center gap-1 rounded-md border border-slate-200 px-2.5 py-1 text-xs font-medium text-slate-700 hover:bg-slate-100"
                        >
                          <Edit2 className="h-3.5 w-3.5" />
                          Edit
                        </button>
                        <button
                          type="button"
                          onClick={() => setDeleteTarget(member)}
                          className="inline-flex min-h-[34px] items-center gap-1 rounded-md border border-rose-200 px-2.5 py-1 text-xs font-medium text-rose-700 hover:bg-rose-50"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                          Hapus
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Add / Edit Member Modal */}
      <Modal
        open={formOpen}
        onClose={() => setFormOpen(false)}
        title={editingMember ? 'Edit Data Anggota' : 'Tambah Anggota Baru'}
        subtitle="Pastikan nomor anggota unik dan status keanggotaan sesuai."
      >
        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label htmlFor="m-number" className="block text-sm font-medium text-slate-700">
                Nomor Anggota *
              </label>
              <input
                id="m-number"
                type="text"
                required
                value={memberNumber}
                onChange={(e) => setMemberNumber(e.target.value)}
                placeholder="Contoh: 001"
                className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm font-mono-num text-slate-900 focus:border-[#0F294A] focus:outline-none"
              />
            </div>

            <div>
              <label htmlFor="m-status" className="block text-sm font-medium text-slate-700">
                Status Keanggotaan *
              </label>
              <select
                id="m-status"
                value={status}
                onChange={(e) => setStatus(e.target.value as MemberStatus)}
                className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-[#0F294A] focus:outline-none"
              >
                <option value="aktif">Aktif</option>
                <option value="tidak_aktif">Tidak Aktif</option>
              </select>
            </div>
          </div>

          <div>
            <label htmlFor="m-name" className="block text-sm font-medium text-slate-700">
              Nama Lengkap *
            </label>
            <input
              id="m-name"
              type="text"
              required
              value={fullName}
              onChange={(e) => setFullName(e.target.value)}
              placeholder="Contoh: Siti Rahmawati"
              className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-[#0F294A] focus:outline-none"
            />
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label htmlFor="m-div" className="block text-sm font-medium text-slate-700">
                Kelas / Bagian Organisasi
              </label>
              <input
                id="m-div"
                type="text"
                value={division}
                onChange={(e) => setDivision(e.target.value)}
                placeholder="Contoh: XII IPA 1 / Divisi Acara"
                className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-[#0F294A] focus:outline-none"
              />
            </div>

            <div>
              <label htmlFor="m-phone" className="block text-sm font-medium text-slate-700">
                Nomor Kontak (Opsional)
              </label>
              <input
                id="m-phone"
                type="tel"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                placeholder="Contoh: 081234567890"
                className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm font-mono-num text-slate-900 focus:border-[#0F294A] focus:outline-none"
              />
            </div>
          </div>

          {formError && (
            <p className="text-sm font-medium text-rose-600" role="alert">
              {formError}
            </p>
          )}

          <div className="flex items-center justify-end gap-3 pt-2 border-t border-slate-100">
            <button
              type="button"
              onClick={() => setFormOpen(false)}
              className="min-h-[40px] rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
            >
              Batal
            </button>
            <button
              type="submit"
              className="min-h-[40px] rounded-lg bg-[#16A34A] px-4 py-2 text-sm font-semibold text-white hover:bg-[#15803D]"
            >
              {editingMember ? 'Simpan Perubahan' : 'Simpan Anggota'}
            </button>
          </div>
        </form>
      </Modal>

      {/* Delete Confirmation Dialog */}
      <ConfirmDialog
        open={Boolean(deleteTarget)}
        onClose={() => setDeleteTarget(null)}
        onConfirm={handleConfirmDelete}
        title="Hapus Data Anggota"
        description="Apakah Anda yakin ingin menghapus anggota ini dari daftar? Riwayat transaksi yang pernah tercatat tetap dipertahankan demi transparansi kas."
        confirmLabel="Ya, Hapus Anggota"
        variant="danger"
        details={
          deleteTarget
            ? [
                { label: 'Nomor Anggota', value: deleteTarget.memberNumber },
                { label: 'Nama Lengkap', value: deleteTarget.fullName },
                { label: 'Kelas / Bagian', value: deleteTarget.division },
              ]
            : undefined
        }
      />
    </div>
  );
};
