import { Request, Response } from 'express';
import axios from 'axios';

export async function handleVerifyKey(req: Request, res: Response): Promise<void> {
  try {
    const { service, key } = req.body || {};
    const cleanKey = typeof key === 'string' ? key.trim() : '';

    if (!cleanKey) {
      res.status(400).json({ valid: false, message: 'Key cannot be empty' });
      return;
    }

    if (service === 'tmdb') {
      try {
        const response = await axios.get(`https://api.themoviedb.org/3/authentication?api_key=${encodeURIComponent(cleanKey)}`, {
          timeout: 6000,
          headers: { 'User-Agent': 'IPTV-Bridge-Verifier/1.0' }
        });
        if (response.status === 200 && response.data?.success) {
          res.json({ valid: true, message: 'Valid TMDB API Key' });
          return;
        }
      } catch (err: any) {
        const msg = err?.response?.data?.status_message || 'Invalid TMDB API Key';
        res.json({ valid: false, message: msg });
        return;
      }
    } else if (service === 'mdblist') {
      try {
        const response = await axios.get(`https://api.mdblist.com/user?apikey=${encodeURIComponent(cleanKey)}`, {
          timeout: 6000,
          headers: { 'User-Agent': 'IPTV-Bridge-Verifier/1.0' }
        });
        if (response.status === 200 && !response.data?.error) {
          const userName = response.data?.user_name || response.data?.name || '';
          res.json({ valid: true, message: userName ? `Valid Key (${userName})` : 'Valid MDBList API Key' });
          return;
        } else {
          res.json({ valid: false, message: response.data?.error || 'Invalid MDBList API Key' });
          return;
        }
      } catch (err: any) {
        const msg = err?.response?.data?.error || 'Invalid MDBList API Key';
        res.json({ valid: false, message: msg });
        return;
      }
    }

    res.status(400).json({ valid: false, message: 'Unsupported service' });
  } catch (e: any) {
    res.status(500).json({ valid: false, message: e.message || 'Server error verifying key' });
  }
}
