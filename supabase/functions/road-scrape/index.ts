import { serve } from "https://deno.land/std@0.168.0/http/server.ts"

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type, x-supabase-client-platform, x-supabase-client-platform-version, x-supabase-client-runtime, x-supabase-client-runtime-version',
}

// BRO and NHAI related URLs to scrape for road condition updates
const SCRAPE_TARGETS = [
  { url: 'https://bro.gov.in', name: 'BRO Official', search: 'road condition advisory' },
  { url: 'https://x.com/BaboraBRO', name: 'BRO Twitter/X', search: 'road condition pass' },
  { url: 'https://nhai.gov.in', name: 'NHAI Official', search: 'highway advisory northeast' },
]

serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response(null, { headers: corsHeaders })
  }

  try {
    const firecrawlApiKey = Deno.env.get('FIRECRAWL_API_KEY')
    if (!firecrawlApiKey) {
      return new Response(
        JSON.stringify({ success: false, error: 'Firecrawl API key not configured' }),
        { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      )
    }

    const lovableApiKey = Deno.env.get('LOVABLE_API_KEY')
    if (!lovableApiKey) {
      return new Response(
        JSON.stringify({ success: false, error: 'LOVABLE_API_KEY not configured' }),
        { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      )
    }

    // Use Firecrawl search to find recent road condition updates
    const searchQuery = 'BRO NHAI road condition northeast India pass advisory 2026'
    
    console.log('Searching for road conditions via Firecrawl...')
    
    const searchResponse = await fetch('https://api.firecrawl.dev/v1/search', {
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${firecrawlApiKey}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        query: searchQuery,
        limit: 10,
        scrapeOptions: { formats: ['markdown'] },
      }),
    })

    const searchData = await searchResponse.json()

    if (!searchResponse.ok) {
      console.error('Firecrawl search error:', searchData)
      return new Response(
        JSON.stringify({ success: false, error: 'Failed to search for road conditions', details: searchData }),
        { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      )
    }

    // Parse the scraped content using AI (Lovable AI Gateway)
    const scrapedContent = (searchData.data || [])
      .map((item: any) => `Source: ${item.url}\nTitle: ${item.title}\n${item.markdown?.substring(0, 1000) || item.description || ''}`)
      .join('\n\n---\n\n')

    if (!scrapedContent.trim()) {
      return new Response(
        JSON.stringify({ 
          success: true, 
          data: [], 
          message: 'No road condition updates found from BRO/NHAI sources',
          updatedAt: new Date().toISOString()
        }),
        { headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      )
    }

    // Use AI to parse scraped content into structured road conditions
    const aiResponse = await fetch('https://api.lovable.dev/v1/chat/completions', {
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${lovableApiKey}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        model: 'gemini-2.5-flash',
        messages: [
          {
            role: 'system',
            content: `You are a road condition parser. Extract road condition updates from the provided text.
Return a JSON array of objects with these fields:
- id: a slug identifier (e.g. "sela-pass-update")
- name: road/pass name
- location: state and region
- status: one of "clear", "restricted", "caution", "unknown"
- statusText: brief description of condition
- source: where this info came from
- sourceUrl: URL of the source

Only include entries about roads in Northeast India (Arunachal Pradesh, Assam, Manipur, Meghalaya, Mizoram, Nagaland, Sikkim, Tripura).
If no relevant road conditions are found, return an empty array.
Return ONLY the JSON array, no other text.`
          },
          {
            role: 'user',
            content: `Parse road conditions from this scraped content:\n\n${scrapedContent}`
          }
        ],
        temperature: 0.1,
      }),
    })

    if (!aiResponse.ok) {
      const aiError = await aiResponse.text()
      console.error('AI parsing error:', aiError)
      return new Response(
        JSON.stringify({ 
          success: true, 
          data: [], 
          message: 'Could not parse road conditions from scraped data',
          rawResults: searchData.data?.length || 0,
          updatedAt: new Date().toISOString()
        }),
        { headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      )
    }

    const aiData = await aiResponse.json()
    let parsedConditions: any[] = []

    try {
      const content = aiData.choices?.[0]?.message?.content || '[]'
      // Clean potential markdown code blocks
      const cleaned = content.replace(/```json\n?/g, '').replace(/```\n?/g, '').trim()
      parsedConditions = JSON.parse(cleaned)
    } catch (parseErr) {
      console.error('Failed to parse AI response:', parseErr)
      parsedConditions = []
    }

    return new Response(
      JSON.stringify({
        success: true,
        data: parsedConditions,
        rawResultsCount: searchData.data?.length || 0,
        updatedAt: new Date().toISOString()
      }),
      { headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    )
  } catch (error) {
    console.error('Error in road-scrape:', error)
    return new Response(
      JSON.stringify({ success: false, error: error instanceof Error ? error.message : 'Internal server error' }),
      { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    )
  }
})
