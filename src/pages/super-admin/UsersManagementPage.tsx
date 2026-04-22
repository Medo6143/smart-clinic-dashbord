import { useEffect, useState } from "react";
import type { Column } from "@/components/ui/Table";
import { Table } from "@/components/ui/Table";
import { Card } from "@/components/ui/Card";
import { Badge } from "@/components/ui/Badge";
import { Dropdown } from "@/components/ui/Dropdown";
import { FirebaseUserRepository } from "@/data/repositories/FirebaseUserRepository";
import { FirebaseClinicRepository } from "@/data/repositories/FirebaseClinicRepository";
import type { User } from "@/domain/entities/User";
import type { Clinic } from "@/domain/entities/Clinic";

const userRepo = new FirebaseUserRepository();
const clinicRepo = new FirebaseClinicRepository();

export default function UsersManagementPage() {
  const [users, setUsers] = useState<User[]>([]);
  const [clinics, setClinics] = useState<Clinic[]>([]);
  const [loading, setLoading] = useState(true);
  const [roleFilter, setRoleFilter] = useState("all");

  useEffect(() => {
    async function fetchData() {
      setLoading(true);
      try {
        const [uData, cData] = await Promise.all([
          userRepo.getAll(),
          clinicRepo.getAll()
        ]);
        setUsers(uData);
        setClinics(cData);
      } catch (error) {
        console.error("Error fetching users:", error);
      } finally {
        setLoading(false);
      }
    }
    fetchData();
  }, []);

  const handleUpdateRole = async (uid: string, newRole: string) => {
    try {
      await userRepo.update(uid, { role: newRole as any });
      setUsers(users.map(u => u.uid === uid ? { ...u, role: newRole as any } : u));
    } catch (error) {
      console.error("Error updating role:", error);
    }
  };

  const getClinicName = (clinicId: string) => {
    return clinics.find(c => c.id === clinicId)?.nameAr || "-";
  };

  const columns: Column<User>[] = [
    { key: "displayName", header: "الاسم" },
    { key: "email", header: "البريد الإلكتروني" },
    { 
      key: "clinicId", 
      header: "العيادة",
      cell: (item) => getClinicName(item.clinicId || "")
    },
    { 
      key: "role", 
      header: "الدور",
      cell: (item) => (
        <Badge variant={item.role === 'admin' ? 'info' : item.role === 'doctor' ? 'success' : 'neutral'}>
          {item.role === 'superadmin' ? 'مدير نظام' : item.role === 'admin' ? 'مدير عيادة' : item.role === 'doctor' ? 'طبيب' : 'مريض'}
        </Badge>
      )
    },
    {
      key: "actions",
      header: "إجراءات",
      cell: (item) => (
        <select 
          className="text-[10px] font-bold bg-transparent border border-outline-variant/20 rounded p-1"
          value={item.role}
          onChange={(e) => handleUpdateRole(item.uid, e.target.value)}
        >
          <option value="patient">مريض</option>
          <option value="doctor">طبيب</option>
          <option value="admin">مدير عيادة</option>
          <option value="superadmin">مدير نظام</option>
        </select>
      )
    }
  ];

  const filteredUsers = roleFilter === "all" ? users : users.filter(u => u.role === roleFilter);

  return (
    <div className="p-8 max-w-7xl mx-auto space-y-8 animate-fade-in" dir="rtl">
      <div className="flex justify-between items-end">
        <div>
          <h1 className="text-3xl font-black font-headline text-on-surface tracking-tight mb-2">
            إدارة المستخدمين
          </h1>
          <p className="text-on-surface-variant font-medium">التحكم في صلاحيات وأدوار جميع المستخدمين في النظام</p>
        </div>
      </div>

      <Card className="p-6">
        <div className="mb-6 w-full md:w-1/3">
          <Dropdown
            label="تصفية حسب الدور"
            value={roleFilter}
            onChange={setRoleFilter}
            options={[
              { label: 'الجميع', value: 'all' },
              { label: 'مدراء العيادات', value: 'admin' },
              { label: 'الأطباء', value: 'doctor' },
              { label: 'المرضى', value: 'patient' },
            ]}
          />
        </div>

        <Table
          data={filteredUsers}
          columns={columns}
          isLoading={loading}
          emptyMessage="لا يوجد مستخدمين"
        />
      </Card>
    </div>
  );
}
