/**
 * NetworkingService - Port of proxy-qwen.py logic to React Native
 * Handles direct Facebook API calls without server dependency
 */

import * as FileSystem from 'expo-file-system';

class NetworkingService {
  constructor() {
    // Facebook API endpoints (from proxy-qwen.py)
    this.GRAPHQL_URL = "https://www.facebook.com/api/graphql/?fewfeed_urlencoded";
    this.UPLOAD_URL = "https://upload.facebook.com/ajax/react_composer/attachments/photo/upload?__a=1";
    
    // GraphQL doc_ids (from proxy-qwen.py)
    this.POST_DOC_ID = "3559434960802556";      // For creating posts
    this.GROUPS_DOC_ID = "3884641628300421";    // For fetching groups
  }

  /**
   * Build standard Facebook request headers (from proxy-qwen.py lines 172-190)
   */
  buildFacebookHeaders(cookieHeader, overrides = {}) {
    const baseHeaders = {
      'Host': 'www.facebook.com',
      'User-Agent': 'Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/129.0.0.0 Safari/537.36',
      'Accept': 'application/json, text/plain, */*',
      'Accept-Language': 'en-US,en;q=0.9',
      'Content-Type': 'application/x-www-form-urlencoded',
      'Origin': 'https://www.facebook.com',
      'Referer': 'https://www.facebook.com/',
      'Cookie': cookieHeader,
      // Security headers required by Facebook
      'Sec-Fetch-Dest': 'empty',
      'Sec-Fetch-Mode': 'cors',
      'Sec-Fetch-Site': 'same-origin',
      'Sec-Ch-Ua': '"Google Chrome";v="129", "Not=A?Brand";v="8", "Chromium";v="129"',
      'Sec-Ch-Ua-Mobile': '?1',
      'Sec-Ch-Ua-Platform': '"Android"',
      'Priority': 'u=1, i',
      ...overrides
    };

    return baseHeaders;
  }

  /**
   * Fetch user's Facebook groups with pagination (port of proxy-qwen.py lines 815-857)
   */
  async fetchGroups(fbDtsg, avValue, cookieHeader) {
    try {
      console.log('🔍 Fetching all Facebook groups with pagination...');
      
      let allGroups = [];
      let cursor = null;
      let hasNextPage = true;
      let pageCount = 0;
      const maxPages = 50; // Safety limit to prevent infinite loops

      while (hasNextPage && pageCount < maxPages) {
        pageCount++;
        console.log(`📄 Fetching page ${pageCount} of groups...`);
        
        // Build payload for groups fetching
        const variables = {
          "adminGroupsCount": 90,
          "memberGroupsCount": 5000,
          "scale": 1.5,
          "count": 50, // Increased from 10 to fetch more per request
          "cursor": cursor
        };
        
        const payload = 
          `fb_dtsg=${encodeURIComponent(fbDtsg)}&av=${encodeURIComponent(avValue)}` +
          `&__dyn=2D_qZPljzChGR8qV8RaJR_nWehb_L96SR_fk4kwWHkSnWjrl10PqoO4YFNURoo4bQF_6Z48zvu34WP3F5S6qAToBcTo_qKamx_bpYvyaaN9YBe9104ToQnFryUFuNTceTPVCdG74Q5NaaHtGYwuWW6ndHRArYaNn9zO4RUd5WC_xwtiohuT-QU3yYk7ttd_sZycXUJkVPd8_Agz5fvYrxkH15nAew-Yy5rSP9ZmjPN4` +
          `&variables=${encodeURIComponent(JSON.stringify(variables))}` +
          `&doc_id=${this.GROUPS_DOC_ID}`;

        const response = await fetch(this.GRAPHQL_URL, {
          method: 'POST',
          headers: this.buildFacebookHeaders(cookieHeader),
          body: payload
        });

        if (!response.ok) {
          console.error(`Groups fetch page ${pageCount} failed with status ${response.status}`);
          if (pageCount === 1) {
            return { success: false, groups: [], error: `HTTP ${response.status}` };
          }
          break; // Return partial results if not first page
        }

        const responseText = await response.text();
        const pageResult = this.parseGroupsResponse(responseText);

        if (!pageResult.success) {
          if (pageCount === 1) {
            return pageResult; // Return error if first page fails
          }
          break; // Stop pagination if page fails but we have some groups
        }

        allGroups = allGroups.concat(pageResult.groups);
        
        // Check for next page cursor
        const cleanText = responseText.replace('for (;;);', '');
        const responseData = JSON.parse(cleanText);
        
        const pageInfo = responseData?.data?.viewer?.groups?.page_info;
        hasNextPage = pageInfo?.has_next_page || false;
        cursor = pageInfo?.end_cursor || null;

        console.log(`✅ Page ${pageCount}: ${pageResult.groups.length} groups, hasNextPage: ${hasNextPage}`);
        
        // Small delay between requests to be respectful
        if (hasNextPage) {
          await new Promise(resolve => setTimeout(resolve, 1000));
        }
      }

      console.log(`🎯 Fetched ${allGroups.length} total groups in ${pageCount} pages`);
      return { success: true, groups: allGroups, error: null };
      
    } catch (error) {
      console.error('Error fetching groups:', error);
      return { success: false, groups: [], error: error.message };
    }
  }

  /**
   * Parse Facebook groups response
   */
  parseGroupsResponse(responseText) {
    try {
      // Remove Facebook's JSON prefix
      const cleanText = responseText.replace('for (;;);', '');
      const responseData = JSON.parse(cleanText);
      
      console.log('📊 Parsing groups response data');
      console.log('🔍 Response structure debug:');
      console.log('  - Has data:', !!responseData.data);
      console.log('  - Has viewer:', !!responseData.data?.viewer);
      console.log('  - Has groups:', !!responseData.data?.viewer?.groups);
      console.log('  - Response keys:', Object.keys(responseData));
      
      // Log the full response structure for debugging (first 2000 chars)
      console.log('📋 Full response preview:', JSON.stringify(responseData, null, 2).substring(0, 2000));
      
      if (responseData.errors) {
        console.error('❌ Facebook returned errors:', responseData.errors);
        return { success: false, groups: [], error: 'Facebook API returned errors' };
      }
      
      // Try multiple parsing strategies
      let groups = [];
      
      // Strategy 1: Standard GraphQL structure (data.viewer.groups.edges)
      groups = this.parseStandardGraphQLStructure(responseData);
      if (groups.length > 0) {
        console.log(`✅ Strategy 1 successful: Found ${groups.length} groups using standard GraphQL structure`);
        return { success: true, groups, error: null };
      }
      
      // Strategy 2: Alternative GraphQL structure (data.groups.edges or data.user.groups.edges)
      groups = this.parseAlternativeGraphQLStructure(responseData);
      if (groups.length > 0) {
        console.log(`✅ Strategy 2 successful: Found ${groups.length} groups using alternative GraphQL structure`);
        return { success: true, groups, error: null };
      }
      
      // Strategy 3: Direct groups array (data.groups or responseData.groups)
      groups = this.parseDirectGroupsArray(responseData);
      if (groups.length > 0) {
        console.log(`✅ Strategy 3 successful: Found ${groups.length} groups using direct array structure`);
        return { success: true, groups, error: null };
      }
      
      // Strategy 4: Deep search for any groups-like structures
      groups = this.parseDeepSearch(responseData);
      if (groups.length > 0) {
        console.log(`✅ Strategy 4 successful: Found ${groups.length} groups using deep search`);
        return { success: true, groups, error: null };
      }
      
      console.log('❌ All parsing strategies failed - no groups found in response');
      return { success: true, groups: [], error: null };
      
    } catch (error) {
      console.error('Error parsing groups response:', error);
      console.error('Response parsing failed - response length:', responseText.length);
      console.error('Response preview:', responseText.substring(0, 500));
      return { success: false, groups: [], error: 'Failed to parse response' };
    }
  }

  /**
   * Strategy 1: Parse standard GraphQL structure (data.viewer.groups.edges)
   */
  parseStandardGraphQLStructure(responseData) {
    const groups = [];
    
    try {
      if (responseData.data?.viewer?.groups?.edges) {
        const edges = responseData.data.viewer.groups.edges;
        console.log(`🔍 Strategy 1: Found ${edges.length} edges in data.viewer.groups.edges`);
        
        for (let i = 0; i < edges.length; i++) {
          const edge = edges[i];
          if (edge?.node) {
            const group = this.extractGroupData(edge.node);
            if (group) groups.push(group);
          }
        }
      }
    } catch (error) {
      console.log('Strategy 1 failed:', error.message);
    }
    
    return groups;
  }

  /**
   * Strategy 2: Parse alternative GraphQL structures
   */
  parseAlternativeGraphQLStructure(responseData) {
    const groups = [];
    
    try {
      // Try data.groups.edges
      if (responseData.data?.groups?.edges) {
        const edges = responseData.data.groups.edges;
        console.log(`🔍 Strategy 2a: Found ${edges.length} edges in data.groups.edges`);
        
        for (const edge of edges) {
          if (edge?.node) {
            const group = this.extractGroupData(edge.node);
            if (group) groups.push(group);
          }
        }
      }
      
      // Try data.user.groups.edges
      if (groups.length === 0 && responseData.data?.user?.groups?.edges) {
        const edges = responseData.data.user.groups.edges;
        console.log(`🔍 Strategy 2b: Found ${edges.length} edges in data.user.groups.edges`);
        
        for (const edge of edges) {
          if (edge?.node) {
            const group = this.extractGroupData(edge.node);
            if (group) groups.push(group);
          }
        }
      }
      
      // Try data.viewer.groups.nodes (direct nodes without edges)
      if (groups.length === 0 && responseData.data?.viewer?.groups?.nodes) {
        const nodes = responseData.data.viewer.groups.nodes;
        console.log(`🔍 Strategy 2c: Found ${nodes.length} nodes in data.viewer.groups.nodes`);
        
        for (const node of nodes) {
          const group = this.extractGroupData(node);
          if (group) groups.push(group);
        }
      }
    } catch (error) {
      console.log('Strategy 2 failed:', error.message);
    }
    
    return groups;
  }

  /**
   * Strategy 3: Parse direct groups arrays
   */
  parseDirectGroupsArray(responseData) {
    const groups = [];
    
    try {
      // Try data.groups as direct array
      if (Array.isArray(responseData.data?.groups)) {
        const groupsArray = responseData.data.groups;
        console.log(`🔍 Strategy 3a: Found ${groupsArray.length} groups in data.groups array`);
        
        for (const groupData of groupsArray) {
          const group = this.extractGroupData(groupData);
          if (group) groups.push(group);
        }
      }
      
      // Try responseData.groups as direct array
      if (groups.length === 0 && Array.isArray(responseData.groups)) {
        const groupsArray = responseData.groups;
        console.log(`🔍 Strategy 3b: Found ${groupsArray.length} groups in responseData.groups array`);
        
        for (const groupData of groupsArray) {
          const group = this.extractGroupData(groupData);
          if (group) groups.push(group);
        }
      }
    } catch (error) {
      console.log('Strategy 3 failed:', error.message);
    }
    
    return groups;
  }

  /**
   * Strategy 4: Deep search for any group-like structures
   */
  parseDeepSearch(responseData) {
    const groups = [];
    
    try {
      console.log('🔍 Strategy 4: Performing deep search for group structures...');
      
      // Recursively search for arrays that might contain groups
      const findGroupArrays = (obj, path = '') => {
        if (!obj || typeof obj !== 'object') return;
        
        for (const [key, value] of Object.entries(obj)) {
          const currentPath = path ? `${path}.${key}` : key;
          
          if (Array.isArray(value) && value.length > 0) {
            // Check if this array contains group-like objects
            const firstItem = value[0];
            if (firstItem && typeof firstItem === 'object') {
              // Look for group-like properties
              if (this.looksLikeGroup(firstItem)) {
                console.log(`🔍 Strategy 4: Found potential groups array at ${currentPath} with ${value.length} items`);
                
                for (const item of value) {
                  const group = this.extractGroupData(item);
                  if (group) groups.push(group);
                }
              }
              
              // Also check if items have node property (GraphQL edge structure)
              if (firstItem.node && this.looksLikeGroup(firstItem.node)) {
                console.log(`🔍 Strategy 4: Found potential GraphQL edges at ${currentPath} with ${value.length} items`);
                
                for (const edge of value) {
                  if (edge.node) {
                    const group = this.extractGroupData(edge.node);
                    if (group) groups.push(group);
                  }
                }
              }
            }
          } else if (typeof value === 'object') {
            findGroupArrays(value, currentPath);
          }
        }
      };
      
      findGroupArrays(responseData);
    } catch (error) {
      console.log('Strategy 4 failed:', error.message);
    }
    
    return groups;
  }

  /**
   * Check if an object looks like a Facebook group
   */
  looksLikeGroup(obj) {
    if (!obj || typeof obj !== 'object') return false;
    
    // A group typically has an id and either a name or title
    return (obj.id && (obj.name || obj.title)) ||
           (obj.id && obj.group_name) ||
           (obj.group_id || obj.groupId);
  }

  /**
   * Extract standardized group data from various possible formats
   */
  extractGroupData(groupData) {
    if (!groupData || typeof groupData !== 'object') return null;
    
    try {
      // Handle different possible field names
      const id = groupData.id || groupData.group_id || groupData.groupId;
      const name = groupData.name || groupData.title || groupData.group_name || groupData.groupName;
      
      if (!id) {
        console.log('⚠️ Group data missing ID:', Object.keys(groupData));
        return null;
      }
      
      const group = {
        id: String(id),
        name: name || `Group ${id}`,
        memberCount: groupData.member_count || groupData.memberCount || groupData.members || 0,
        isAdmin: groupData.viewer_is_admin || groupData.viewerIsAdmin || groupData.is_admin || groupData.isAdmin || false,
        profilePictureUrl: groupData.profile_picture?.uri || groupData.profilePicture?.uri || groupData.picture || null
      };
      
      console.log(`    ✅ Extracted group: ${group.name} (${group.id})`);
      return group;
    } catch (error) {
      console.log(`⚠️ Failed to extract group data:`, error.message);
      return null;
    }
  }

  /**
   * Extract fb_dtsg token from Facebook pages (port of proxy-qwen.py lines 270-474)
   */
  async extractFbDtsg(cookieHeader) {
    console.log('🔍 Extracting fb_dtsg from Facebook...');
    
    const fbHeaders = {
      'User-Agent': 'Mozilla/5.0 (Linux; Android 10; SM-G975F) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/91.0.4472.120 Mobile Safari/537.36',
      'Accept': 'text/html,application/xhtml+xml,application/xml;q=0.9,image/webp,image/apng,*/*;q=0.8',
      'Accept-Language': 'en-US,en;q=0.9',
      'Accept-Encoding': 'gzip',
      'Cookie': cookieHeader,
      'Cache-Control': 'no-cache',
      'Pragma': 'no-cache',
      // Security headers required by Facebook for navigation requests
      'Sec-Fetch-Dest': 'document',
      'Sec-Fetch-Mode': 'navigate',
      'Sec-Fetch-Site': 'none',
      'Sec-Fetch-User': '?1',
      'Upgrade-Insecure-Requests': '1'
    };

    // Try different Facebook endpoints (from proxy-qwen.py lines 292-299)
    const urlsToTry = [
      'https://m.facebook.com/help',
      'https://m.facebook.com/groups', 
      'https://m.facebook.com/home.php',
      'https://m.facebook.com/',
      'https://www.facebook.com/groups',
      'https://www.facebook.com/'
    ];

    for (const url of urlsToTry) {
      try {
        console.log(`🌐 Requesting ${url} to extract fb_dtsg...`);
        
        const response = await fetch(url, {
          method: 'GET',
          headers: fbHeaders
        });

        if (response.ok) {
          const text = await response.text();
          console.log(`📊 Response from ${url}: ${text.length} characters (content hidden for security)`);
          
          // Extract fb_dtsg using regex patterns (from proxy-qwen.py lines 328-336)
          const patterns = [
            /\["DTSG(?:Initial|Init)Data"\s*,\s*\[\s*\]\s*,\s*\{\s*"token"\s*:\s*"([^"]+)"/,
            /"dtsg"\s*:\s*\{\s*"token"\s*:\s*"([^"]+)"/,
            /name=["']fb_dtsg["']\s+value=["']([^"']+)["']/,
            /fb_dtsg["']?\s*[:=]\s*["']([^"']+)["']/,
            /"token":"([^"]+)"[^}]*"async_get_token"/,
            /async_get_token":"([^"]+)"/
          ];

          for (const pattern of patterns) {
            const match = pattern.exec(text);
            if (match) {
              const fbDtsg = match[1];
              console.log(`✅ Found fb_dtsg using pattern: ${pattern.toString().substring(0, 50)}...`);
              console.log(`🔑 fb_dtsg: [REDACTED-${fbDtsg.length}chars]`);
              return fbDtsg;
            }
          }
          
          console.log(`⚠️ No fb_dtsg patterns matched in ${url}`);
        } else {
          console.log(`⚠️ HTTP ${response.status} from ${url}`);
        }
      } catch (error) {
        console.log(`⚠️ Error fetching from ${url}: ${error.message}`);
        continue;
      }
    }

    console.log('❌ Could not extract fb_dtsg from any Facebook page');
    return null;
  }

  /**
   * Upload photo to Facebook (port of proxy-qwen.py lines 1180-1321)
   */
  async uploadPhoto(photoData, fbDtsg, cookieHeader) {
    try {
      console.log('🚀 Starting photo upload process');
      
      if (!photoData) {
        console.error('No photo data provided');
        return null;
      }

      // Handle photo data format
      let b64Data, contentType;
      if (typeof photoData === 'object') {
        b64Data = photoData.data || '';
        contentType = photoData.type || 'image/jpeg';
      } else {
        contentType = 'image/jpeg';
        b64Data = photoData;
        
        if (photoData.includes(';base64,')) {
          const parts = photoData.split(';base64,');
          contentType = parts[0].split(':')[1] || 'image/jpeg';
          b64Data = parts[1] || photoData;
        }
      }

      // Calculate size from base64 data
      const decodedSize = Math.floor((b64Data.length * 3) / 4);
      console.log(`📊 Photo data size: ${decodedSize} bytes`);

      // Write base64 data to temporary file (React Native FormData needs file:// URIs)
      const fileName = `temp_photo_${Date.now()}.${this.getFileExtension(contentType)}`;
      const tempUri = `${FileSystem.documentDirectory}${fileName}`;
      
      await FileSystem.writeAsStringAsync(tempUri, b64Data, {
        encoding: FileSystem.EncodingType.Base64,
      });
      
      console.log(`📁 Wrote photo to temporary file: ${tempUri}`);

      // Build multipart form data using file URI
      const formData = new FormData();
      
      formData.append('fb_dtsg', fbDtsg);
      formData.append('source', '8');
      
      // Use file URI for React Native FormData compatibility
      formData.append('farr', {
        uri: tempUri,
        type: contentType,
        name: fileName
      });

      // Upload headers (from proxy-qwen.py lines 1255-1262)
      const uploadHeaders = {
        'Host': 'upload.facebook.com',
        'Origin': 'https://upload.facebook.com',
        'Referer': 'https://upload.facebook.com/',
        'X-FB-Friendly-Name': 'PhotoUpload',
        'Cookie': cookieHeader
        // Note: Don't set Content-Type manually, let FormData handle it
      };

      let photoId = null;
      
      try {
        console.log('📤 Sending photo upload request to Facebook');
        const response = await fetch(this.UPLOAD_URL, {
          method: 'POST',
          headers: uploadHeaders,
          body: formData
        });

        console.log(`📊 Photo upload response status: ${response.status}`);
        
        if (!response.ok) {
          console.error(`Photo upload failed with status ${response.status}`);
          return null;
        }

        const responseText = await response.text();
        console.log(`📊 Facebook response received (${responseText.length} chars - content hidden for security)`);

        // Parse response to extract photo ID (from proxy-qwen.py lines 1283-1297)
        try {
          const cleanText = responseText.replace('for (;;);', '');
          const jsonMatch = cleanText.match(/{.*}/);
          
          if (jsonMatch) {
            const responseData = JSON.parse(jsonMatch[0]);
            
            if (responseData.payload && responseData.payload.photoID) {
              photoId = responseData.payload.photoID;
              console.log(`✅ Successfully extracted photo ID: ${photoId}`);
            } else {
              console.error('Response structure doesn\'t match expected format');
              console.error('Response structure error - keys found:', Object.keys(responseData || {}));
            }
          } else {
            console.error('No JSON found in response');
          }
        } catch (error) {
          console.error('Error parsing photo upload response:', error);
        }
        
      } finally {
        // Clean up temporary file
        try {
          await FileSystem.deleteAsync(tempUri, { idempotent: true });
          console.log(`🗑️ Cleaned up temporary file: ${tempUri}`);
        } catch (cleanupError) {
          console.warn(`⚠️ Failed to cleanup temp file ${tempUri}:`, cleanupError);
        }
      }

      return photoId;
    } catch (error) {
      console.error('Unexpected error in uploadPhoto:', error);
      return null;
    }
  }

  /**
   * Create post in Facebook group (port of proxy-qwen.py lines 1323-1482)
   */
  async createPost(groupId, content, photoIds, fbDtsg, avValue, cookieHeader) {
    try {
      console.log(`🚀 Creating post in group ${groupId}`);

      // Build GraphQL variables (from proxy-qwen.py lines 1326-1343)
      const variables = {
        input: {
          source: "WWW",
          attachments: [],
          message: {
            ranges: [],
            text: content
          },
          inline_activities: [],
          explicit_place_id: "0",
          tracking: [null],
          audience: {
            to_id: groupId
          },
          actor_id: avValue,
          client_mutation_id: Date.now().toString()
        }
      };

      // Add photo attachments if provided
      if (photoIds && photoIds.length > 0) {
        for (const photoId of photoIds) {
          variables.input.attachments.push({
            photo: { id: photoId }
          });
        }
        console.log(`📷 Adding ${photoIds.length} photo attachment(s) to post`);
      }

      // Build multipart form data (from proxy-qwen.py lines 1351-1374)
      const boundary = `----WebKitFormBoundary${this.generateRandomString(16)}`;
      const formParts = [];
      
      formParts.push(`--${boundary}`);
      formParts.push('Content-Disposition: form-data; name="fb_dtsg"');
      formParts.push('');
      formParts.push(fbDtsg);
      
      formParts.push(`--${boundary}`);
      formParts.push('Content-Disposition: form-data; name="variables"');
      formParts.push('');
      formParts.push(JSON.stringify(variables));
      
      formParts.push(`--${boundary}`);
      formParts.push('Content-Disposition: form-data; name="doc_id"');
      formParts.push('');
      formParts.push(this.POST_DOC_ID);
      
      formParts.push(`--${boundary}--`);
      
      const body = formParts.join('\r\n');

      // Post headers (from proxy-qwen.py lines 1375-1378)
      const postHeaders = this.buildFacebookHeaders(cookieHeader, {
        'Content-Type': `multipart/form-data; boundary=${boundary}`
      });

      console.log(`📤 Sending post creation request to Facebook`);
      const response = await fetch(this.GRAPHQL_URL, {
        method: 'POST',
        headers: postHeaders,
        body: body
      });

      console.log(`📊 Facebook response status: ${response.status}`);
      
      if (!response.ok) {
        console.error(`Post creation failed with status ${response.status}`);
        return { success: false, postUrl: null };
      }

      const responseText = await response.text();
      console.log(`📊 Facebook response received (${responseText.length} chars - content hidden for security)`);

      // Parse response and extract post URL (from proxy-qwen.py lines 1401-1476)
      try {
        const cleanText = responseText.replace('for (;;);', '');
        const responseData = JSON.parse(cleanText);
        
        console.log('📊 Parsed response data');

        // Check for successful post creation
        if (responseData.data && responseData.data.story_create) {
          if (responseData.data.story_create && 
              responseData.data.story_create.story && 
              responseData.data.story_create.story.id) {
            console.log('✅ Detected success via story_id');
            const postUrl = this.extractPostUrl(responseData);
            return { success: true, postUrl };
          }

          if (responseData.data.story_create !== null) {
            console.log('✅ Detected partial success - story_create exists');
            const postUrl = this.extractPostUrl(responseData);
            return { success: true, postUrl };
          }
        }

        // Check for errors
        if (responseData.errors) {
          const errorMessages = responseData.errors.map(error => error.message || '');
          console.log('⚠️ Facebook returned warnings:', errorMessages);

          // Check if errors are non-fatal (from proxy-qwen.py lines 1433-1449)
          const nonFatalWarnings = [
            'missing_required_variable_value',
            'field_type_no_match', 
            'field_exception'
          ];

          const allNonFatal = errorMessages.every(msg => 
            nonFatalWarnings.some(warning => msg.includes(warning))
          );

          if (allNonFatal) {
            console.log('✅ All errors are non-fatal warnings, considering post successful');
            const postUrl = this.extractPostUrl(responseData);
            return { success: true, postUrl };
          }

          console.error('❌ Facebook returned fatal errors:', errorMessages);
          return { success: false, postUrl: null };
        }

        console.log('✅ No errors detected, assuming success');
        const postUrl = this.extractPostUrl(responseData);
        return { success: true, postUrl };

      } catch (error) {
        console.error('Error parsing response:', error);
        
        if (responseText.toLowerCase().includes('<html')) {
          console.error('Received HTML instead of JSON (likely login redirect)');
          return { success: false, postUrl: null };
        }

        return { success: false, postUrl: null };
      }

    } catch (error) {
      console.error('Error creating post:', error);
      return { success: false, postUrl: null };
    }
  }

  /**
   * Extract post URL from Facebook response (port of proxy-qwen.py lines 1136-1178)
   */
  extractPostUrl(responseData) {
    try {
      if (responseData.data && responseData.data.story_create) {
        const storyCreate = responseData.data.story_create;
        
        if (storyCreate && storyCreate.story) {
          const story = storyCreate.story;
          
          // Extract group ID
          let groupId = null;
          if (story.to && story.to.id) {
            groupId = story.to.id;
          }
          
          // Extract post ID - prefer legacy_story_hideable_id
          let postId = null;
          if (story.legacy_story_hideable_id) {
            postId = story.legacy_story_hideable_id;
          } else if (story.id) {
            const rawId = story.id;
            if (rawId.includes('Uzpf') && rawId.includes(':')) {
              postId = rawId.split(':').pop();
            } else {
              postId = rawId;
            }
          }
          
          if (groupId && postId) {
            const postUrl = `https://www.facebook.com/groups/${groupId}/posts/${postId}/`;
            console.log(`📎 Extracted post URL: ${postUrl}`);
            return postUrl;
          }
        }
      }
      
      console.log('⚠️ Could not find post URL in response structure');
      return null;
    } catch (error) {
      console.error('Error extracting post URL:', error);
      return null;
    }
  }

  // Helper methods

  generateRandomString(length) {
    const chars = 'abcdefghijklmnopqrstuvwxyz';
    let result = '';
    for (let i = 0; i < length; i++) {
      result += chars.charAt(Math.floor(Math.random() * chars.length));
    }
    return result;
  }

  getFileExtension(contentType) {
    if (contentType.includes('/')) {
      return contentType.split('/')[1];
    }
    return 'jpg';
  }
}

export default NetworkingService;