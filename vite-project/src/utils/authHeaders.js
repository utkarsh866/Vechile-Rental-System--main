export function getStoredUser() {
  try {
    const raw = localStorage.getItem('user');
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
}

export function getAuthHeaders() {
  const user = getStoredUser();
  return user?.token ? { Authorization: `Bearer ${user.token}` } : {};
}

export function getVehicleOwnerInfo(vehicle, currentUser = getStoredUser()) {
  const ownerObj = vehicle?.ownerId && typeof vehicle.ownerId === 'object' ? vehicle.ownerId : null;
  const ownerId =
    ownerObj?._id ||
    ownerObj?.id ||
    (typeof vehicle?.ownerId === 'string' ? vehicle.ownerId : '');
  const currentUserId = currentUser?._id || currentUser?.id || '';

  return {
    name: vehicle?.ownerName || ownerObj?.username || '',
    email: vehicle?.ownerEmail || ownerObj?.email || '',
    phone: vehicle?.ownerPhone || '',
    isOwnListing: Boolean(currentUserId && ownerId && String(ownerId) === String(currentUserId)),
  };
}
