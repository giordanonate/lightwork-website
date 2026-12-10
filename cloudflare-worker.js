// Cloudflare Worker for LightWork R2 Bucket
// Deploy this as a Worker and bind it to your R2 bucket

export default {
  async fetch(request, env) {
    const corsHeaders = {
      'Access-Control-Allow-Origin': '*',
      'Access-Control-Allow-Methods': 'GET, OPTIONS',
      'Access-Control-Allow-Headers': 'Content-Type',
    };

    if (request.method === 'OPTIONS') {
      return new Response(null, { headers: corsHeaders });
    }

    try {
      // List all objects in the bucket with pagination
      const allObjects = [];
      let cursor = undefined;
      do {
        const listed = await env.LIGHTWORK_BUCKET.list({ limit: 1000, cursor });
        allObjects.push(...listed.objects);
        cursor = listed.truncated ? listed.cursor : undefined;
      } while (cursor);

      // Load dimensions manifest (width/height for each file, keyed by R2 object key)
      let dimensions = {};
      const dimsObj = await env.LIGHTWORK_BUCKET.get('dimensions.json');
      if (dimsObj) {
        dimensions = await dimsObj.json();
      }

      // R2 public URL base
      const baseUrl = 'https://pub-456f19304a5c430d8c184ecc68198a3c.r2.dev';

      // Filter for media files and return {url, width, height} per item
      // R2 keys are like "Bothead/122.png" (no Portfolio-Content prefix).
      // Manifest keys are stored as "Portfolio-Content/Bothead/122.png".
      const mediaItems = allObjects
        .filter(obj => obj.key.match(/\.(jpg|jpeg|png|gif|webp|mp4|mov)$/i))
        .filter(obj => obj.key.includes('/') && !obj.key.startsWith('logos/'))
        .map(obj => {
          const item = { url: `${baseUrl}/${obj.key}` };
          const dims = dimensions[`Portfolio-Content/${obj.key}`];
          if (dims) {
            item.width = dims.width;
            item.height = dims.height;
          }
          return item;
        });

      return new Response(JSON.stringify(mediaItems), {
        headers: {
          'Content-Type': 'application/json',
          ...corsHeaders,
        },
      });
    } catch (error) {
      return new Response(JSON.stringify({ error: error.message }), {
        status: 500,
        headers: {
          'Content-Type': 'application/json',
          ...corsHeaders,
        },
      });
    }
  },
};
