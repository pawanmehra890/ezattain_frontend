// Mock Supabase Client for local UI demonstration (no backend connection required)
const getLocalInvitations = () => {
  if (typeof window === 'undefined') return [];
  const raw = localStorage.getItem('employee_invitations');
  const data = raw ? JSON.parse(raw) : [];
  
  if (data.length === 0) {
    // Pre-populate with one dummy submitted invitation so the user has something to review immediately
    const defaultDummy = {
      id: 'inv-dummy-1',
      first_name: 'John',
      last_name: 'Doe',
      invited_email: 'johndoe@example.com',
      mobile: '5551234567',
      country_code: '+1',
      mobile_verified: true,
      status: 'submitted',
      company_id: 'all', // Dynamic matching fallback
      address: '123 Main St',
      city: 'New York',
      state: 'NY',
      zipcode: '10001',
      country: 'United States',
      photo_url: 'https://images.unsplash.com/photo-1534528741775-53994a69daeb?auto=format&fit=crop&q=80&w=200',
      signature_url: 'data:image/svg+xml;utf8,<svg xmlns="http://www.w3.org/2000/svg" width="100" height="30"><text x="10" y="20" font-family="cursive" font-size="16">John Doe</text></svg>',
      token: 'demo-token-johndoe',
      created_at: new Date(Date.now() - 3600000).toISOString(),
    };
    return [defaultDummy];
  }
  return data;
};

const setLocalInvitations = (invs: any[]) => {
  if (typeof window === 'undefined') return;
  localStorage.setItem('employee_invitations', JSON.stringify(invs));
};

export const supabase = {
  from: (table: string) => {
    return {
      select: (columns: string = '*') => {
        return {
          eq: (field: string, value: any) => {
            return {
              single: async () => {
                if (table === 'employee_invitations') {
                  const invs = getLocalInvitations();
                  let found = invs.find((x: any) => x[field] === value || (field === 'company_id' && x.company_id === 'all') || (field === 'token' && x.token === value));
                  
                  // If searching by token and it doesn't exist, dynamically create it on the fly to support quick manual token testing (e.g. token=32)
                  if (!found && field === 'token' && value) {
                    found = {
                      id: 'inv-' + Math.random().toString(36).substr(2, 9),
                      first_name: 'Invited',
                      last_name: 'Employee',
                      invited_email: `employee_${value}@example.com`,
                      mobile: '',
                      country_code: '+1',
                      mobile_verified: false,
                      status: 'pending',
                      company_id: 'all',
                      token: value,
                      created_at: new Date().toISOString(),
                    };
                    invs.push(found);
                    setLocalInvitations(invs);
                  }

                  if (found) {
                    const cloned = { ...found };
                    if (cloned.company_id === 'all' && field === 'company_id') cloned.company_id = value;
                    return { data: cloned, error: null };
                  }
                  return { data: null, error: { message: 'Invitation not found' } };
                }
                return { data: null, error: { message: 'Not found' } };
              },
              order: (sortField: string, options: any) => {
                const filtered = getLocalInvitations().map((x: any) => {
                  const cloned = { ...x };
                  if (cloned.company_id === 'all') cloned.company_id = value;
                  return cloned;
                }).filter((x: any) => x[field] === value);
                return Promise.resolve({
                  data: filtered,
                  error: null
                });
              },
              then: (callback: any) => {
                // For direct promises within ReviewInvitationDialog
                if (table === 'company_roles') {
                  const roles = [
                    { id: 'role-1', name: 'Supervisor' },
                    { id: 'role-2', name: 'Case Manager' },
                    { id: 'role-3', name: 'Security Staff' },
                  ];
                  return Promise.resolve(callback({ data: roles, error: null }));
                }
                if (table === 'departments') {
                  const departments = [
                    { id: 'dept-1', name: 'Case Management' },
                    { id: 'dept-2', name: 'Clinical Staff' },
                    { id: 'dept-3', name: 'Security' },
                    { id: 'dept-4', name: 'Administration' },
                  ];
                  return Promise.resolve(callback({ data: departments, error: null }));
                }
                if (table === 'shelters') {
                  const shelters = [
                    { id: 'shelter-1', name: 'Downtown Hope Center', status: 'active' },
                    { id: 'shelter-2', name: 'Westside Family Shelter', status: 'active' },
                    { id: 'shelter-3', name: 'Northside Youth Shelter', status: 'active' },
                    { id: 'shelter-4', name: 'Inactive Test Shelter', status: 'inactive' },
                  ];
                  return Promise.resolve(callback({ data: shelters, error: null }));
                }
                return Promise.resolve(callback({ data: [], error: null }));
              }
            };
          },
          order: (sortField: string, options: any) => {
            return Promise.resolve({
              data: getLocalInvitations(),
              error: null
            });
          }
        };
      },
      insert: async (row: any) => {
        if (table === 'employee_invitations') {
          const invs = getLocalInvitations();
          const newRow = {
            id: 'inv-' + Math.random().toString(36).substr(2, 9),
            created_at: new Date().toISOString(),
            ...row
          };
          invs.unshift(newRow);
          setLocalInvitations(invs);
          return { data: newRow, error: null };
        }
        return { data: null, error: { message: 'Insert error' } };
      },
      update: (patch: any) => {
        return {
          eq: async (field: string, value: any) => {
            if (table === 'employee_invitations') {
              const invs = getLocalInvitations();
              const idx = invs.findIndex((x: any) => x[field] === value || (field === 'token' && x.token === value));
              if (idx !== -1) {
                invs[idx] = { ...invs[idx], ...patch };
                setLocalInvitations(invs);
                return { data: invs[idx], error: null };
              }
              return { data: null, error: { message: 'Invitation not found' } };
            }
            return { data: null, error: { message: 'Update error' } };
          }
        };
      }
    };
  },
  functions: {
    invoke: async (functionName: string, options: any) => {
      if (functionName === 'approve-employee-verification') {
        const { invitation_id, action } = options.body;
        const invs = getLocalInvitations();
        const idx = invs.findIndex((x: any) => x.id === invitation_id);
        if (idx !== -1) {
          invs[idx].status = action === 'approve' ? 'approved' : 'rejected';
          setLocalInvitations(invs);
          return { data: { success: true }, error: null };
        }
        return { data: { success: false, error: 'Invitation not found' }, error: null };
      }
      return { data: { success: false, error: 'Function not found' }, error: null };
    }
  }
};
