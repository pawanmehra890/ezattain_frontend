import { getCompanies, type Company } from '@/lib/api/companies';

export async function resolveCompanyFromUrlParams(
  companyId: string | null,
  companyName: string | null,
): Promise<Company | null> {
  if (!companyId) return null;

  const response = await getCompanies({ page: 1, limit: 100 });
  const match = response.data?.data.find((company) => company.id === companyId);
  if (match) return match;

  if (companyName) {
    return {
      id: companyId,
      companyName,
      email: '',
      firstName: '',
      lastName: '',
      mobileNumber: '',
      isActive: true,
      hasPlan: true,
      companyAddress: '',
      country: '',
      state: '',
      city: '',
      activatedAt: '',
      createdAt: '',
      updatedAt: '',
      facilityCount: 0,
    };
  }

  return null;
}
