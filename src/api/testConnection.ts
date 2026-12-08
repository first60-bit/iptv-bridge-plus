import { Request, Response } from 'express';
import { XtreamClient } from '../iptv/xtream';
import { parseM3UPlaylist } from '../iptv/m3u';
import { getItems } from '../iptv/provider';
import axios from 'axios';
import { UserConfig } from '../types';
import { validateConfig } from '../utils/config';

export async function handleTestConnection(req: Request, res: Response) {
  try {
    let { type, host, username, password, m3uUrl, tmdbApiKey } = req.body;

    if (type === 'xtream' && host) {
      let clean = String(host).trim();
      if (!clean.startsWith('http://') && !clean.startsWith('https://')) {
        clean = `http://${clean}`;
      }
      try {
        const parsed = new URL(clean);
        host = `${parsed.protocol}//${parsed.host}`;
        if (!username && parsed.searchParams.get('username')) {
          username = parsed.searchParams.get('username')!;
        }
        if (!password && parsed.searchParams.get('password')) {
          password = parsed.searchParams.get('password')!;
        }
      } catch {}
    }

    const configError = validateConfig({ type, host, username, password, m3uUrl } as UserConfig);
    if (configError) {
      res.status(400).json({ success: false, error: configError });
      return;
    }

    let categories: any[] = [];
    let statusMessage = 'تم الاتصال بنجاح!';
    let tmdbValid = false;

    // Test TMDB Key if provided
    if (tmdbApiKey) {
      try {
        const tmdbRes = await axios.get(`https://api.themoviedb.org/3/configuration?api_key=${tmdbApiKey}`, { timeout: 6000 });
        if (tmdbRes.data && tmdbRes.data.images) {
          tmdbValid = true;
        }
      } catch {
        tmdbValid = false;
      }
    }

    if (type === 'xtream') {
      if (!host || !username || !password) {
        res.status(400).json({ success: false, error: 'الرابط، اسم المستخدم، وكلمة المرور مطلوبة.' });
        return;
      }

      const client = new XtreamClient(host, username, password);
      const [authData, loadedCategories] = await Promise.all([
        client.authenticate(),
        client.getCategories()
      ]);
      categories = loadedCategories;
      
      const userInfo = authData?.user_info;
      statusMessage = `تم الاتصال بنجاح! المستخدم: ${userInfo?.username || username} (الحالة: ${userInfo?.status || 'Active'})`;

      // Background pre-warm streams cache for ultra-fast initial searches
      setTimeout(async () => {
        try {
          const cfg: UserConfig = {
            type: 'xtream',
            host,
            username,
            password,
            includeMovies: true,
            includeSeries: true
          };
          await Promise.allSettled([
            getItems(cfg, 'movie'),
            getItems(cfg, 'series')
          ]);
        } catch (e) {
          console.error('Background cache pre-warm error:', e);
        }
      }, 50);

      res.json({
        success: true,
        message: statusMessage,
        categories,
        tmdbValid,
        userInfo: {
          username: userInfo?.username,
          status: userInfo?.status,
          expDate: userInfo?.exp_date ? new Date(parseInt(userInfo.exp_date, 10) * 1000).toLocaleDateString() : 'Unlimited',
          activeCons: `${userInfo?.active_cons || 0} / ${userInfo?.max_connections || '∞'}`
        }
      });
      return;
    } else if (type === 'm3u') {
      if (!m3uUrl) {
        res.status(400).json({ success: false, error: 'رابط قائمة M3U مطلوب.' });
        return;
      }

      const parsed = await parseM3UPlaylist(m3uUrl);
      res.json({
        success: true,
        message: `تم تحليل قائمة M3U بنجاح! وُجد ${parsed.items.length} عنصر ضمن ${parsed.categories.length} تصنيف.`,
        categories: parsed.categories,
        tmdbValid,
        totalItems: parsed.items.length
      });
      return;
    }

    res.status(400).json({ success: false, error: 'نوع المزود غير صحيح.' });
  } catch (err: any) {
    const status = err?.response?.status;
    let message = err?.message || 'فشل الاتصال بمزود IPTV.';
    if (status === 404) {
      message = 'السيرفر أعاد خطأ 404 (غير موجود). تأكد من كتابة عنوان السيرفر الرئيسي فقط مع المنفذ (مثل http://example.com:8080) دون مسارات إضافية.';
    } else if (status === 401 || status === 513) {
      message = 'بيانات الدخول غير صحيحة (اسم المستخدم أو كلمة المرور غير مطابقة أو الاشتراك منتهي). تأكد من صحة اسم المستخدم وكلمة المرور وصلاحية الاشتراك.';
    } else if (status === 403) {
      message = 'مزود الخدمة حظر الاتصال (403 Forbidden). تأكد من أن السيرفر لا يمنع الاتصال من الخارج أو قفل IP.';
    } else if (err?.code === 'ECONNABORTED' || err?.code === 'ETIMEDOUT') {
      message = 'انتهت مهلة الاتصال بالسيرفر (Timeout). قد يكون السيرفر بطيئاً جداً أو تحت الضغط.';
    } else if (err?.code === 'ENOTFOUND' || err?.code === 'EAI_AGAIN') {
      message = 'تعذر الوصول إلى اسم النطاق (DNS Not Found). تأكد من صحة كتابة العنوان.';
    }
    console.error('Test Connection Error:', { code: err?.code, status, message: err?.message });
    res.status(status === 401 || status === 403 ? status : 502).json({
      success: false,
      error: message
    });
  }
}
