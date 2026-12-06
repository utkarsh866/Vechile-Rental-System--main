import axios from 'axios';
import { getAuthHeaders } from './authHeaders';

export const AI_BASE_URL = (import.meta.env.VITE_AI_API_URL || 'http://localhost:8000/chat').replace(/\/chat\/?$/, '');

export function fileToBase64(file) {
  return new Promise((resolve, reject) => {
    if (!file) {
      reject(new Error('No image file selected.'));
      return;
    }
    const reader = new FileReader();
    reader.onloadend = () => resolve(String(reader.result || ''));
    reader.onerror = () => reject(new Error('Failed to read selected image file.'));
    reader.readAsDataURL(file);
  });
}

export function getStoredUser() {
  try {
    return JSON.parse(localStorage.getItem('user') || 'null');
  } catch {
    return null;
  }
}

export async function verifyDlWithVision({ imageBase64, user, vehicleType }) {
  const userId = user?._id || user?.id || null;
  const res = await axios.post(`${AI_BASE_URL}/vision/verify-dl`, {
    image_base64: imageBase64,
    user_id: userId,
    username: user?.username || null,
    vehicle_type: vehicleType || null,
  });
  const data = res.data;

  // Persist verified KYC status on non-admin customer backend profile + localStorage
  if (userId && !user?.isAdmin) {
    try {
      const savePayload = {
        verified: data.verdict === 'verified' && Boolean(data.is_valid_dl),
        licenseNumber: data.license_number || '',
        holderName: data.holder_name || '',
        expiryDate: data.expiry_date || '',
        vehicleClasses: Array.isArray(data.vehicle_classes) ? data.vehicle_classes : [],
        confidence: Number(data.confidence || 0),
        verdict: data.verdict || 'needs_review',
        summary: data.summary || '',
      };
      const persistRes = await axios.put(`/api/user/${userId}/dl-verification`, savePayload, {
        headers: getAuthHeaders(),
        withCredentials: true,
      });
      const updatedDl = persistRes.data?.dlVerification || savePayload;
      const latestUser = getStoredUser();
      if (latestUser) {
        localStorage.setItem('user', JSON.stringify({ ...latestUser, dlVerification: updatedDl }));
        window.dispatchEvent(new Event('userUpdated'));
      }
    } catch (persistErr) {
      console.warn('Could not persist DL KYC to backend profile:', persistErr);
    }
  }

  return data;
}

export async function inspectDamageWithVision({
  imageBase64,
  beforeImageBase64 = null,
  stage = 'pre_trip',
  vehicleName = null,
  user = null,
}) {
  const res = await axios.post(
    `${AI_BASE_URL}/vision/inspect-damage`,
    {
      image_base64: imageBase64,
      before_image_base64: beforeImageBase64 || null,
      stage,
      vehicle_name: vehicleName || null,
      user_id: user?._id || user?.id || null,
      username: user?.username || null,
    },
    { headers: getAuthHeaders() }
  );
  return res.data;
}

export async function attachInspectionToBooking({ bookingId, stage, result }) {
  const normalizedStage = stage === 'postTrip' || stage === 'post_trip' ? 'postTrip' : 'preTrip';
  const payload = {
    stage: normalizedStage,
    inspection: {
      conditionScore: Number(result?.condition_score || 0),
      overallSeverity: String(result?.overall_severity || 'none'),
      verdict: String(result?.verdict || 'cleared'),
      summary: String(result?.summary || ''),
      damagesCount: Array.isArray(result?.damages) ? result.damages.length : 0,
      estimatedRepairInr: String(result?.estimated_repair_inr || '₹0'),
    },
  };
  const res = await axios.put(`/api/booking/${bookingId}/inspection`, payload, {
    headers: getAuthHeaders(),
    withCredentials: true,
  });
  return res.data;
}
