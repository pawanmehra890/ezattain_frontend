'use client';

import { useState, useEffect } from 'react';
import { addDevice, type AddDeviceRequest, getDeviceTypeLabel } from '@/lib/api/machines';
import { getDepartments } from '@/lib/api/departments';
import { getAllClients } from '@/lib/api/clients';
import Modal from '@/components/Modal';

interface Machine {
    id: string;
    machineId: string;
    serialNumber: string;
    modelNumber: string;
    location: string;
    ipAddress: string;
    shelterId: string;
    shelterName: string;
    assignedClientId?: string;
    assignedClientName?: string;
    status: 'active' | 'inactive' | 'maintenance';
}

const initialMachines: Machine[] = [
    {
        id: '1',
        machineId: 'MACH-001',
        serialNumber: 'SN-123456',
        modelNumber: 'MODEL-X1',
        location: 'Lobby - Front Desk',
        ipAddress: '192.168.1.100',
        shelterId: '1',
        shelterName: 'Downtown Shelter',
        assignedClientId: '1',
        assignedClientName: 'James Wilson',
        status: 'active',
    },
    {
        id: '2',
        machineId: 'MACH-002',
        serialNumber: 'SN-123457',
        modelNumber: 'MODEL-X1',
        location: 'Room 101',
        ipAddress: '192.168.1.101',
        shelterId: '1',
        shelterName: 'Downtown Shelter',
        status: 'active',
    },
    {
        id: '3',
        machineId: 'MACH-003',
        serialNumber: 'SN-123458',
        modelNumber: 'MODEL-X2',
        location: 'Lobby - Reception',
        ipAddress: '192.168.1.102',
        shelterId: '2',
        shelterName: 'Eastside Haven',
        assignedClientId: '2',
        assignedClientName: 'Maria Garcia',
        status: 'active',
    },
];

const shelters = [
    { id: '1', name: 'Downtown Shelter', machineLimit: 5 },
    { id: '2', name: 'Eastside Haven', machineLimit: 3 },
    { id: '3', name: 'Community Care Center', machineLimit: 4 },
];

export default function MachinesPage() {
    const [machines, setMachines] = useState<Machine[]>(initialMachines);
    const [isModalOpen, setIsModalOpen] = useState(false);
    const [isSubmitting, setIsSubmitting] = useState(false);
    const [error, setError] = useState<string | null>(null);
    const [departments, setDepartments] = useState<Array<{ id: number; name: string }>>([]);
    const [employees, setEmployees] = useState<Array<{ id: number; name: string; enrollId: string }>>([]);
    const [formData, setFormData] = useState<AddDeviceRequest>({
        series: '',
        type: 9, // Default to AI dynamic face machine
        name: '',
        departmentIds: [],
        staffIds: [],
        spstaffIds: [],
        modelname: '',
        ip: '',
        remark: '',
    });

    // Fetch departments and employees on mount
    useEffect(() => {
        fetchDepartments();
        fetchEmployees();
    }, []);

    const fetchDepartments = async () => {
        try {
            const response = await getDepartments({});
            if (response.data && response.data.data) {
                // Flatten hierarchical departments
                const flattenDepartments = (depts: any[]): any[] => {
                    const result: any[] = [];
                    depts.forEach((dept) => {
                        result.push({ id: dept.id, name: dept.name });
                        if (dept.children && dept.children.length > 0) {
                            result.push(...flattenDepartments(dept.children));
                        }
                    });
                    return result;
                };
                setDepartments(flattenDepartments(response.data.data));
            }
        } catch (err) {
            console.error('Failed to fetch departments:', err);
        }
    };

    const fetchEmployees = async () => {
        try {
            const response = await getAllClients();
            if (response.data) {
                setEmployees(
                    response.data
                        .filter((emp) => emp.enrollId)
                        .map((emp) => ({
                            id: parseInt(emp.enrollId || '0'),
                            name: `${emp.firstName} ${emp.lastName}`.trim() || '',
                            enrollId: emp.enrollId || '',
                        }))
                        .filter((emp) => emp.id > 0)
                );
            }
        } catch (err) {
            console.error('Failed to fetch employees:', err);
        }
    };

    const handleOpenModal = () => {
        setFormData({
            series: '',
            type: 9,
            name: '',
            departmentIds: [],
            staffIds: [],
            spstaffIds: [],
            modelname: '',
            ip: '',
            remark: '',
        });
        setError(null);
        setIsModalOpen(true);
    };

    const handleCloseModal = () => {
        setIsModalOpen(false);
        setError(null);
        setFormData({
            series: '',
            type: 9,
            name: '',
            departmentIds: [],
            staffIds: [],
            spstaffIds: [],
            modelname: '',
            ip: '',
            remark: '',
        });
    };

    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault();
        setIsSubmitting(true);
        setError(null);

        // Validate required fields
        if (!formData.series || !formData.name || formData.departmentIds.length === 0) {
            setError('Please fill in all required fields: Series, Name, and at least one Department');
            setIsSubmitting(false);
            return;
        }

        try {
            const response = await addDevice(formData);
            if (response.error) {
                setError(response.error);
                setIsSubmitting(false);
                return;
            }

            // Success - close modal and refresh
            handleCloseModal();
            // Optionally refresh machines list here
            alert('Machine added successfully!');
        } catch (err) {
            setError(err instanceof Error ? err.message : 'Failed to add machine');
        } finally {
            setIsSubmitting(false);
        }
    };

    const handleDepartmentChange = (deptId: number, checked: boolean) => {
        if (checked) {
            setFormData({
                ...formData,
                departmentIds: [...formData.departmentIds, deptId],
            });
        } else {
            setFormData({
                ...formData,
                departmentIds: formData.departmentIds.filter((id) => id !== deptId),
            });
        }
    };

    const handleStaffChange = (staffId: number, checked: boolean, isSuper: boolean = false) => {
        if (isSuper) {
            if (checked) {
                setFormData({
                    ...formData,
                    spstaffIds: [...(formData.spstaffIds || []), staffId],
                });
            } else {
                setFormData({
                    ...formData,
                    spstaffIds: (formData.spstaffIds || []).filter((id) => id !== staffId),
                });
            }
        } else {
            if (checked) {
                setFormData({
                    ...formData,
                    staffIds: [...(formData.staffIds || []), staffId],
                });
            } else {
                setFormData({
                    ...formData,
                    staffIds: (formData.staffIds || []).filter((id) => id !== staffId),
                });
            }
        }
    };

    const handleDelete = (id: string) => {
        if (confirm('Are you sure you want to delete this machine?')) {
            setMachines(machines.filter(m => m.id !== id));
        }
    };

    const getStatusColor = (status: string) => {
        switch (status) {
            case 'active':
                return 'bg-green-100 text-green-800 dark:bg-green-900 dark:text-green-200';
            case 'inactive':
                return 'bg-gray-100 text-gray-800 dark:bg-gray-700 dark:text-gray-300';
            case 'maintenance':
                return 'bg-yellow-100 text-yellow-800 dark:bg-yellow-900 dark:text-yellow-200';
            default:
                return 'bg-gray-100 text-gray-800 dark:bg-gray-700 dark:text-gray-300';
        }
    };

    const getShelterMachineCount = (shelterId: string) => {
        return machines.filter(m => m.shelterId === shelterId).length;
    };

    return (
        <div>
            <div className="mb-6">
                <h1 className="text-3xl font-bold text-gray-900 dark:text-white mb-2">Machines</h1>
                <p className="text-gray-600 dark:text-gray-400">Manage machines and their assignments</p>
            </div>

            <div className="bg-white dark:bg-gray-800 rounded-lg shadow-sm border border-gray-200 dark:border-gray-700">
                <div className="p-4 border-b border-gray-200 dark:border-gray-700 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
                    <div className="flex-1" />
                    <button
                        onClick={handleOpenModal}
                        className="inline-flex items-center gap-2 px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white font-medium rounded-md transition-colors"
                    >
                        <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4v16m8-8H4" />
                        </svg>
                        Add Machine
                    </button>
                </div>

                <div className="overflow-x-auto">
                    <table className="w-full">
                        <thead className="bg-gray-50 dark:bg-gray-900">
                            <tr>
                                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 dark:text-gray-400 uppercase tracking-wider">
                                    Machine ID
                                </th>
                                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 dark:text-gray-400 uppercase tracking-wider">
                                    Serial Number
                                </th>
                                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 dark:text-gray-400 uppercase tracking-wider">
                                    Model Number
                                </th>
                                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 dark:text-gray-400 uppercase tracking-wider">
                                    Location
                                </th>
                                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 dark:text-gray-400 uppercase tracking-wider">
                                    IP Address
                                </th>
                                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 dark:text-gray-400 uppercase tracking-wider">
                                    Shelter
                                </th>
                                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 dark:text-gray-400 uppercase tracking-wider">
                                    Assigned Client
                                </th>
                                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 dark:text-gray-400 uppercase tracking-wider">
                                    Status
                                </th>
                                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 dark:text-gray-400 uppercase tracking-wider">
                                    Actions
                                </th>
                            </tr>
                        </thead>
                        <tbody className="bg-white dark:bg-gray-800 divide-y divide-gray-200 dark:divide-gray-700">
                            {machines.length === 0 ? (
                                <tr>
                                    <td colSpan={9} className="px-6 py-8 text-center text-gray-500 dark:text-gray-400">
                                        No machines found
                                    </td>
                                </tr>
                            ) : (
                                machines.map((machine) => (
                                    <tr key={machine.id} className="hover:bg-gray-50 dark:hover:bg-gray-700">
                                        <td className="px-6 py-4 whitespace-nowrap text-sm font-medium text-gray-900 dark:text-white">
                                            {machine.machineId}
                                        </td>
                                        <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-600 dark:text-gray-400">
                                            {machine.serialNumber}
                                        </td>
                                        <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-600 dark:text-gray-400">
                                            {machine.modelNumber}
                                        </td>
                                        <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-600 dark:text-gray-400">
                                            {machine.location}
                                        </td>
                                        <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-600 dark:text-gray-400">
                                            {machine.ipAddress}
                                        </td>
                                        <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-600 dark:text-gray-400">
                                            {machine.shelterName}
                                        </td>
                                        <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-600 dark:text-gray-400">
                                            {machine.assignedClientName || '-'}
                                        </td>
                                        <td className="px-6 py-4 whitespace-nowrap">
                                            <span
                                                className={`inline-flex px-2 py-1 text-xs font-semibold rounded-full ${getStatusColor(
                                                    machine.status
                                                )}`}
                                            >
                                                {machine.status}
                                            </span>
                                        </td>
                                        <td className="px-6 py-4 whitespace-nowrap text-sm font-medium">
                                            <button
                                                onClick={() => handleDelete(machine.id)}
                                                className="text-red-600 dark:text-red-400 hover:text-red-800 dark:hover:text-red-600"
                                                title="Delete"
                                            >
                                                <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                                    <path
                                                        strokeLinecap="round"
                                                        strokeLinejoin="round"
                                                        strokeWidth={2}
                                                        d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16"
                                                    />
                                                </svg>
                                            </button>
                                        </td>
                                    </tr>
                                ))
                            )}
                        </tbody>
                    </table>
                </div>
            </div>

            {/* Add Machine Modal */}
            <Modal
                isOpen={isModalOpen}
                onClose={handleCloseModal}
                title="Add New Machine"
                description="Enter the machine information below (Maximum 50 devices)"
            >
                {error && (
                    <div className="mb-4 p-3 bg-red-50 dark:bg-red-900/20 border border-red-200 dark:border-red-800 rounded-md">
                        <p className="text-sm text-red-800 dark:text-red-200">{error}</p>
                    </div>
                )}

                <form onSubmit={handleSubmit} className="space-y-4 max-h-[80vh] overflow-y-auto pr-2">
                    {/* Required Fields */}
                    <div>
                        <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
                            Serial Number <span className="text-red-500">*</span>
                        </label>
                        <input
                            type="text"
                            required
                            value={formData.series}
                            onChange={(e) => setFormData({ ...formData, series: e.target.value })}
                            placeholder="Device serial number"
                            className="w-full px-3 py-2 border border-gray-300 dark:border-gray-600 rounded-md bg-white dark:bg-gray-700 text-gray-900 dark:text-white focus:ring-2 focus:ring-blue-500 focus:border-transparent outline-none"
                        />
                    </div>

                    <div>
                        <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
                            Device Type <span className="text-red-500">*</span>
                        </label>
                        <select
                            required
                            value={formData.type}
                            onChange={(e) => setFormData({ ...formData, type: parseInt(e.target.value) as AddDeviceRequest['type'] })}
                            className="w-full px-3 py-2 border border-gray-300 dark:border-gray-600 rounded-md bg-white dark:bg-gray-700 text-gray-900 dark:text-white focus:ring-2 focus:ring-blue-500 focus:border-transparent outline-none"
                        >
                            <option value={0}>Attendance machine</option>
                            <option value={1}>Access control machine</option>
                            <option value={2}>Access control machine (two doors)</option>
                            <option value={3}>Access control machine (four doors)</option>
                            <option value={4}>Face attendance machine</option>
                            <option value={5}>Face access control machine</option>
                            <option value={6}>Palm print attendance machine</option>
                            <option value={7}>Palm print access control machine</option>
                            <option value={9}>AI dynamic face machine</option>
                        </select>
                    </div>

                    <div>
                        <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
                            Device Name <span className="text-red-500">*</span>
                        </label>
                        <input
                            type="text"
                            required
                            value={formData.name}
                            onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                            placeholder="Device name"
                            className="w-full px-3 py-2 border border-gray-300 dark:border-gray-600 rounded-md bg-white dark:bg-gray-700 text-gray-900 dark:text-white focus:ring-2 focus:ring-blue-500 focus:border-transparent outline-none"
                        />
                    </div>

                    <div>
                        <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
                            Departments <span className="text-red-500">*</span>
                        </label>
                        <div className="max-h-40 overflow-y-auto border border-gray-300 dark:border-gray-600 rounded-md p-2 bg-white dark:bg-gray-700">
                            {departments.length === 0 ? (
                                <p className="text-sm text-gray-500 dark:text-gray-400">Loading departments...</p>
                            ) : (
                                departments.map((dept) => (
                                    <label key={dept.id} className="flex items-center gap-2 py-1">
                                        <input
                                            type="checkbox"
                                            checked={formData.departmentIds.includes(dept.id)}
                                            onChange={(e) => handleDepartmentChange(dept.id, e.target.checked)}
                                            className="rounded border-gray-300 text-blue-600 focus:ring-blue-500"
                                        />
                                        <span className="text-sm text-gray-700 dark:text-gray-300">
                                            {dept.name} (ID: {dept.id})
                                        </span>
                                    </label>
                                ))
                            )}
                        </div>
                        {formData.departmentIds.length > 0 && (
                            <p className="mt-1 text-xs text-gray-500 dark:text-gray-400">
                                Selected: {formData.departmentIds.length} department(s)
                            </p>
                        )}
                    </div>

                    {/* Optional Fields */}
                    <div>
                        <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
                            Device Administrators
                        </label>
                        <div className="max-h-40 overflow-y-auto border border-gray-300 dark:border-gray-600 rounded-md p-2 bg-white dark:bg-gray-700">
                            {employees.length === 0 ? (
                                <p className="text-sm text-gray-500 dark:text-gray-400">Loading employees...</p>
                            ) : (
                                employees.map((emp) => (
                                    <label key={emp.id} className="flex items-center gap-2 py-1">
                                        <input
                                            type="checkbox"
                                            checked={formData.staffIds?.includes(emp.id) || false}
                                            onChange={(e) => handleStaffChange(emp.id, e.target.checked, false)}
                                            className="rounded border-gray-300 text-blue-600 focus:ring-blue-500"
                                        />
                                        <span className="text-sm text-gray-700 dark:text-gray-300">
                                            {emp.name} (Enroll: {emp.enrollId})
                                        </span>
                                    </label>
                                ))
                            )}
                        </div>
                        {formData.staffIds && formData.staffIds.length > 0 && (
                            <p className="mt-1 text-xs text-gray-500 dark:text-gray-400">
                                Selected: {formData.staffIds.length} administrator(s)
                            </p>
                        )}
                    </div>

                    <div>
                        <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
                            Device Super Users
                        </label>
                        <div className="max-h-40 overflow-y-auto border border-gray-300 dark:border-gray-600 rounded-md p-2 bg-white dark:bg-gray-700">
                            {employees.length === 0 ? (
                                <p className="text-sm text-gray-500 dark:text-gray-400">Loading employees...</p>
                            ) : (
                                employees.map((emp) => (
                                    <label key={emp.id} className="flex items-center gap-2 py-1">
                                        <input
                                            type="checkbox"
                                            checked={formData.spstaffIds?.includes(emp.id) || false}
                                            onChange={(e) => handleStaffChange(emp.id, e.target.checked, true)}
                                            className="rounded border-gray-300 text-blue-600 focus:ring-blue-500"
                                        />
                                        <span className="text-sm text-gray-700 dark:text-gray-300">
                                            {emp.name} (Enroll: {emp.enrollId})
                                        </span>
                                    </label>
                                ))
                            )}
                        </div>
                        {formData.spstaffIds && formData.spstaffIds.length > 0 && (
                            <p className="mt-1 text-xs text-gray-500 dark:text-gray-400">
                                Selected: {formData.spstaffIds.length} super user(s)
                            </p>
                        )}
                    </div>

                    <div className="grid grid-cols-2 gap-4">
                        <div>
                            <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
                                Model Name
                            </label>
                            <input
                                type="text"
                                value={formData.modelname || ''}
                                onChange={(e) => setFormData({ ...formData, modelname: e.target.value })}
                                placeholder="e.g., AI08"
                                className="w-full px-3 py-2 border border-gray-300 dark:border-gray-600 rounded-md bg-white dark:bg-gray-700 text-gray-900 dark:text-white focus:ring-2 focus:ring-blue-500 focus:border-transparent outline-none"
                            />
                        </div>

                        <div>
                            <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
                                IP Address
                            </label>
                            <input
                                type="text"
                                value={formData.ip || ''}
                                onChange={(e) => setFormData({ ...formData, ip: e.target.value })}
                                placeholder="e.g., 192.168.1.100"
                                className="w-full px-3 py-2 border border-gray-300 dark:border-gray-600 rounded-md bg-white dark:bg-gray-700 text-gray-900 dark:text-white focus:ring-2 focus:ring-blue-500 focus:border-transparent outline-none"
                            />
                        </div>
                    </div>

                    <div>
                        <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
                            Remark
                        </label>
                        <textarea
                            value={formData.remark || ''}
                            onChange={(e) => setFormData({ ...formData, remark: e.target.value })}
                            placeholder="Additional remarks"
                            rows={3}
                            className="w-full px-3 py-2 border border-gray-300 dark:border-gray-600 rounded-md bg-white dark:bg-gray-700 text-gray-900 dark:text-white focus:ring-2 focus:ring-blue-500 focus:border-transparent outline-none"
                        />
                    </div>

                    <div className="flex justify-end gap-3 pt-4">
                        <button
                            type="button"
                            onClick={handleCloseModal}
                            disabled={isSubmitting}
                            className="px-4 py-2 border border-gray-300 dark:border-gray-600 rounded-md text-gray-700 dark:text-gray-300 bg-white dark:bg-gray-700 hover:bg-gray-50 dark:hover:bg-gray-600 transition-colors disabled:opacity-50"
                        >
                            Cancel
                        </button>
                        <button
                            type="submit"
                            disabled={isSubmitting}
                            className="px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white font-medium rounded-md transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
                        >
                            {isSubmitting ? (
                                <span className="flex items-center gap-2">
                                    <svg
                                        className="animate-spin h-4 w-4 text-white"
                                        xmlns="http://www.w3.org/2000/svg"
                                        fill="none"
                                        viewBox="0 0 24 24"
                                    >
                                        <circle
                                            className="opacity-25"
                                            cx="12"
                                            cy="12"
                                            r="10"
                                            stroke="currentColor"
                                            strokeWidth="4"
                                        ></circle>
                                        <path
                                            className="opacity-75"
                                            fill="currentColor"
                                            d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"
                                        ></path>
                                    </svg>
                                    Adding...
                                </span>
                            ) : (
                                'Add Machine'
                            )}
                        </button>
                    </div>
                </form>
            </Modal>
        </div>
    );
}

