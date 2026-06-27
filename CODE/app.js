
        pdfjsLib.GlobalWorkerOptions.workerSrc = 'https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.4.120/pdf.worker.min.js';

        let bomData = [];
        let bomHierarchy = {}; // New: Store hierarchical structure
        let partIdCounter = 0;
        let activeDropdown = null;
        let currentFilter = 'all'; // Track current filter state
        let expandedSections = new Set(); // Track which sections are expanded
        let currentFileHash = ''; // Track current file hash

        // Load data from localStorage on page load
        function generateFileHash(data) {
            // Create a hash based on part numbers and structure
            const hashString = data.map(p => `${p.partNumber}|${p.subAssembly}|${p.fullAssembly}`).sort().join(';;');
            let hash = 0;
            for (let i = 0; i < hashString.length; i++) {
                const char = hashString.charCodeAt(i);
                hash = ((hash << 5) - hash) + char;
                hash = hash & hash; // Convert to 32-bit integer
            }
            return 'file_' + Math.abs(hash).toString(36);
        }

        function buildHierarchy(data) {
            // Rebuild hierarchy structure from bomData array
            const hierarchy = {};
            
            data.forEach(part => {
                const mainKey = part.fullAssembly || 'Main Assembly';
                const subKey = part.subAssembly || 'General Parts';
                
                // Initialize main assembly if doesn't exist
                if (!hierarchy[mainKey]) {
                    hierarchy[mainKey] = {
                        partNumber: mainKey,
                        description: part.fullAssemblyName || mainKey, // Use stored name
                        type: 'full-assembly',
                        subAssemblies: {}
                    };
                }
                
                // Initialize sub-assembly if doesn't exist
                if (!hierarchy[mainKey].subAssemblies[subKey]) {
                    hierarchy[mainKey].subAssemblies[subKey] = {
                        partNumber: subKey,
                        description: part.subAssemblyName || subKey, // Use stored name
                        type: 'sub-assembly',
                        parts: []
                    };
                }
                
                // Add part to sub-assembly (IMPORTANT: same object reference)
                hierarchy[mainKey].subAssemblies[subKey].parts.push(part);
            });
            
            // Rebuild mini sub-assembly structure with references
            Object.keys(hierarchy).forEach(mainKey => {
                const main = hierarchy[mainKey];
                Object.keys(main.subAssemblies).forEach(subKey => {
                    const sub = main.subAssemblies[subKey];
                    
                    // Find all unique mini sub-assemblies in this sub-assembly
                    const miniSubMap = new Map();
                    sub.parts.forEach(part => {
                        if (part.miniSubAssembly && !miniSubMap.has(part.miniSubAssembly)) {
                            // Create mini sub-assembly entry with stored description
                            miniSubMap.set(part.miniSubAssembly, {
                                partNumber: part.miniSubAssembly,
                                description: part.miniSubAssemblyName || part.miniSubAssembly, // Use stored name
                                isMiniSubAssembly: true,
                                nestedParts: []
                            });
                        }
                    });
                    
                    // Convert map to array and add to parts at the beginning
                    const miniSubAssemblies = Array.from(miniSubMap.values());
                    
                    // For each mini sub-assembly, populate its nestedParts array
                    miniSubAssemblies.forEach(miniSub => {
                        miniSub.nestedParts = [];
                        // Find all parts that belong to this mini sub-assembly
                        sub.parts.forEach(part => {
                            if (!part.isMiniSubAssembly && part.miniSubAssembly === miniSub.partNumber) {
                                miniSub.nestedParts.push(part);
                            }
                        });
                    });
                    
                    // Remove regular parts that belong to mini sub-assemblies from main parts array
                    const regularParts = sub.parts.filter(p => !p.miniSubAssembly);
                    
                    // Rebuild parts array: mini sub-assemblies first, then regular parts
                    sub.parts = [...miniSubAssemblies, ...regularParts];
                });
            });
            
            return hierarchy;
        }

        function loadFromLocalStorage() {
            // Load the last used file
            const lastFileHash = localStorage.getItem('bomTracker_lastFile');
            console.log('Loading from localStorage, lastFileHash:', lastFileHash);
            
            if (lastFileHash) {
                const savedData = localStorage.getItem(`bomTracker_${lastFileHash}`);
                console.log('Saved data exists:', !!savedData);
                
                if (savedData) {
                    try {
                        const parsed = JSON.parse(savedData);
                        bomData = parsed.bomData || [];
                        partIdCounter = parsed.partIdCounter || 0;
                        expandedSections = new Set(parsed.expandedSections || []);
                        currentFileHash = lastFileHash;
                        
                        console.log(`Loaded ${bomData.length} parts from localStorage`);
                        
                        // ALWAYS rebuild hierarchy from bomData to ensure object references are correct
                        if (bomData.length > 0) {
                            console.log('Rebuilding hierarchy from bomData to ensure object references');
                            bomHierarchy = buildHierarchy(bomData);
                            
                            renderHierarchicalTable();
                            document.getElementById('search-input').disabled = false;
                            document.getElementById('export-btn').disabled = false;
                            document.getElementById('export-assembled-btn').disabled = false;
                            document.getElementById('export-pending-btn').disabled = false;
                            document.getElementById('reset-btn').disabled = false;
                            document.getElementById('export-changes-btn').disabled = false;
                            document.getElementById('filter-select').disabled = false;
                            showToast('Previous data loaded successfully', 'success');
                        }
                    } catch (e) {
                        console.error('Error loading data:', e);
                        showToast('Error loading saved data', 'error');
                    }
                }
            } else {
                console.log('No previous file hash found');
            }
        }

        // Save data to localStorage
        function saveToLocalStorage() {
            if (!currentFileHash) {
                console.warn('Cannot save: no currentFileHash set');
                return;
            }
            
            // Ensure hierarchy exists, rebuild if necessary
            if (!bomHierarchy || Object.keys(bomHierarchy).length === 0) {
                if (bomData.length > 0) {
                    console.warn('Hierarchy missing, rebuilding before save');
                    bomHierarchy = buildHierarchy(bomData);
                }
            }
            
            const dataToSave = {
                bomData: bomData,
                bomHierarchy: bomHierarchy,
                partIdCounter: partIdCounter,
                expandedSections: Array.from(expandedSections),
                timestamp: new Date().toISOString()
            };
            
            try {
                // Save to file-specific key
                localStorage.setItem(`bomTracker_${currentFileHash}`, JSON.stringify(dataToSave));
                
                // Also save the last used file hash
                localStorage.setItem('bomTracker_lastFile', currentFileHash);
                
                console.log(`Data saved successfully for hash: ${currentFileHash}`);
            } catch (e) {
                console.error('Error saving to localStorage:', e);
                showToast('Failed to save data: ' + e.message, 'error');
            }
        }

        // Close dropdown when clicking anywhere on the page
        document.addEventListener('click', function(event) {
            if (activeDropdown && !event.target.closest('.quantity-cell')) {
                closeDropdown();
            }
        });

        function closeDropdown() {
            if (activeDropdown) {
                const dropdown = document.getElementById(`dropdown-${activeDropdown}`);
                if (dropdown) {
                    dropdown.style.display = 'none';
                }
                activeDropdown = null;
            }
        }

        function showToast(message, type = '') {
            const toast = document.getElementById('toast');
            toast.textContent = message;
            toast.className = 'toast';
            
            if (type) {
                toast.classList.add(type);
            }
            
            toast.classList.add('show');
            
            setTimeout(() => {
                toast.classList.remove('show');
            }, 3000);
        }

        function parseCSV(csvText) {
            const lines = csvText.split('\n');
            const newBomData = [];
            const seenParts = new Set(); // Track duplicates
            const componentRegex = /\[(.*?)\]\s*(.*)/; 

            // Process all lines (not just from line 2)
            for (let i = 0; i < lines.length; i++) {
                const line = lines[i].trim();
                if (!line) continue;

                const columns = line.match(/(?:"[^"]*"|[^,])+/g) || [];
                
                // Check ALL columns in the line
                for (let j = 0; j < columns.length; j++) {
                    const componentCell = columns[j] ? columns[j].trim().replace(/"/g, '') : '';
                    const match = componentCell.match(componentRegex);
                    
                    if (match && match[1]) {
                        const partNumber = match[1].trim();
                        const description = match[2] ? match[2].trim() : '';
                        
                        // Look for quantity in next few columns
                        let quantity = 0;
                        for (let k = j + 1; k < Math.min(j + 5, columns.length); k++) {
                            const quantityCell = columns[k] ? columns[k].trim().replace(/"/g, '') : '';
                            const parsedQty = parseInt(quantityCell);
                            if (!isNaN(parsedQty) && parsedQty > 0) {
                                quantity = parsedQty;
                                break;
                            }
                        }

                        // Add part if valid and not a duplicate
                        if (quantity > 0 && 
                            !partNumber.endsWith('000') && 
                            partNumber.length > 0 &&
                            !seenParts.has(partNumber)) {
                            
                            seenParts.add(partNumber);
                            newBomData.push({
                                id: partIdCounter++,
                                partNumber: partNumber,
                                description: description || 'No description',
                                quantity: quantity,
                                assembledQuantity: 0,
                                status: 'Pending',
                                lastUpdatedBy: '',
                                lastUpdatedAt: null
                            });
                        }
                    }
                }
            }
            return newBomData;
        }

        function parseXLSX(data) {
            const workbook = XLSX.read(data, { type: 'array' });
            const newBomData = [];
            const newBomHierarchy = {};
            const componentRegex = /\[(.*?)\]/;
            
            console.log('Excel sheets found:', workbook.SheetNames);
            
            let currentFullAssembly = null;
            let currentFullAssemblyName = null;
            let currentSubAssembly = null;
            let currentSubAssemblyName = null;
            let currentMiniSubAssemblyName = null;
            let mainAssemblyPartNumber = null;
            
            // Process ALL sheets
            workbook.SheetNames.forEach((sheetName, sheetIndex) => {
                const worksheet = workbook.Sheets[sheetName];
                const jsonData = XLSX.utils.sheet_to_json(worksheet, { header: 1, defval: '', blankrows: false });
                
                console.log(`Processing sheet ${sheetIndex + 1}: ${sheetName}, rows: ${jsonData.length}`);

                // First pass: Scan ALL cells to find MAIN assembly (pattern: XX-XXX-XX-000)
                for (let i = 0; i < Math.min(50, jsonData.length); i++) {
                    const row = jsonData[i];
                    if (!row) continue;
                    
                    // Check ALL columns for main assembly
                    for (let col = 0; col < row.length; col++) {
                        const cellValue = row[col] ? row[col].toString().trim() : '';
                        
                        if (cellValue.includes('[') && cellValue.includes(']')) {
                            const match = cellValue.match(componentRegex);
                            if (match && match[1]) {
                                const partNumber = match[1].trim();
                                // Main assembly pattern: XX-XXX-XX-000 (3 segments + 000)
                                if (partNumber.match(/^\d+-\d+-\d+-000$/)) {
                                    const descMatch = cellValue.match(/\[.*?\]\s*(.*)/);
                                    const desc = descMatch && descMatch[1] ? descMatch[1].trim() : partNumber;
                                    
                                    if (!mainAssemblyPartNumber) {
                                        mainAssemblyPartNumber = partNumber;
                                        currentFullAssembly = partNumber;
                                        currentFullAssemblyName = desc;
                                        console.log(`✓ MAIN ASSEMBLY: [${partNumber}] ${desc} (found in column ${col})`);
                                        
                                        newBomHierarchy[partNumber] = {
                                            partNumber: partNumber,
                                            description: desc,
                                            type: 'full-assembly',
                                            subAssemblies: {}
                                        };
                                        break;
                                    }
                                }
                            }
                        }
                    }
                    if (mainAssemblyPartNumber) break;
                }

                // If no main assembly found, try extracting from sheet name
                if (!currentFullAssembly) {
                    const sheetNameMatch = sheetName.match(/(\d+-\d+-\d+-000)/);
                    if (sheetNameMatch && sheetNameMatch[1]) {
                        currentFullAssembly = sheetNameMatch[1];
                        currentFullAssemblyName = sheetName;
                        mainAssemblyPartNumber = sheetNameMatch[1];
                        console.log(`✓ MAIN ASSEMBLY from sheet name: [${currentFullAssembly}]`);
                    } else {
                        currentFullAssembly = sheetName;
                        currentFullAssemblyName = sheetName;
                        mainAssemblyPartNumber = sheetName;
                        console.log(`Using sheet name as main assembly: ${sheetName}`);
                    }
                    
                    newBomHierarchy[currentFullAssembly] = {
                        partNumber: currentFullAssembly,
                        description: currentFullAssemblyName,
                        type: 'full-assembly',
                        subAssemblies: {}
                    };
                }

                // Second pass: Process rows intelligently using hierarchy levels
                let mainDataMaxCol = 0; // Track where main BOM data ends
                let hierarchyLevelCol = -1;
                
                // Quick scan to find where main data typically appears
                for (let i = 0; i < Math.min(20, jsonData.length); i++) {
                    const row = jsonData[i];
                    if (!row) continue;
                    for (let col = 0; col < Math.min(10, row.length); col++) {
                        const cellValue = row[col] ? row[col].toString().trim() : '';
                        if (cellValue.includes('[') && cellValue.includes(']')) {
                            const match = cellValue.match(componentRegex);
                            if (match && match[1]) {
                                // Check next few cells for quantity
                                for (let qCol = col + 1; qCol <= col + 3 && qCol < row.length; qCol++) {
                                    const qVal = row[qCol] ? row[qCol].toString().trim() : '';
                                    if (qVal === 'Nos' || qVal === 'nos' || qVal.toLowerCase().includes('unit')) {
                                        mainDataMaxCol = Math.max(mainDataMaxCol, qCol + 1);
                                        break;
                                    }
                                }
                            }
                        }
                    }
                }
                
                // If we found the data range, use it; otherwise default to first 8 columns
                if (mainDataMaxCol === 0) mainDataMaxCol = 8;
                console.log(`  → Main BOM data detected in columns 0-${mainDataMaxCol}`);
                
                // 🎯 DYNAMIC THRESHOLD DETECTION: Find the column boundary between main and mini sub-assemblies
                let subAssemblyColThreshold = 5; // Default fallback
                console.log(`\n🔍 ANALYZING -000 ITEM DISTRIBUTION FOR DYNAMIC THRESHOLD...`);
                
                const zeroItemsByColumn = {}; // { colNum: count }
                let totalZeroItems = 0;
                
                // Scan rows to find all -000 items and their columns
                for (let i = 0; i < jsonData.length; i++) {
                    const row = jsonData[i];
                    if (!row) continue;
                    
                    for (let col = 0; col < Math.min(row.length, 15); col++) {
                        const cellValue = row[col] ? row[col].toString().trim() : '';
                        if (cellValue.includes('[') && cellValue.includes(']')) {
                            const match = cellValue.match(componentRegex);
                            if (match && match[1]) {
                                const partNumber = match[1].trim();
                                if (partNumber.endsWith('-000')) {
                                    // Skip the main assembly itself (usually in column 0 or 1)
                                    if (col > 1) {
                                        zeroItemsByColumn[col] = (zeroItemsByColumn[col] || 0) + 1;
                                        totalZeroItems++;
                                    }
                                }
                            }
                        }
                    }
                }
                
                console.log(`Found ${totalZeroItems} -000 items (excluding main assembly)`);
                console.log(`Distribution by column:`, zeroItemsByColumn);
                
                if (Object.keys(zeroItemsByColumn).length > 0) {
                    const columns = Object.keys(zeroItemsByColumn).map(Number).sort((a, b) => a - b);
                    const counts = columns.map(col => zeroItemsByColumn[col]);
                    
                    // Find the column with the MOST -000 items (main sub-assemblies)
                    let maxCount = 0;
                    let maxCountCol = columns[0];
                    columns.forEach((col, idx) => {
                        if (counts[idx] > maxCount) {
                            maxCount = counts[idx];
                            maxCountCol = col;
                        }
                    });
                    
                    // The threshold is the column with most -000 items
                    // Any -000 items AFTER this column are mini sub-assemblies
                    subAssemblyColThreshold = maxCountCol;
                    
                    console.log(`📊 Column ${maxCountCol} has ${maxCount} -000 items (MAIN SUB-ASSEMBLIES)`);
                    console.log(`✅ DYNAMIC THRESHOLD SET: col <= ${subAssemblyColThreshold} = main sub-assemblies, col > ${subAssemblyColThreshold} = mini sub-assemblies`);
                    
                    // Log mini sub-assemblies if found
                    const miniSubCols = columns.filter(c => c > subAssemblyColThreshold);
                    if (miniSubCols.length > 0) {
                        const miniSubCount = miniSubCols.reduce((sum, col) => sum + zeroItemsByColumn[col], 0);
                        console.log(`🔷 Found ${miniSubCount} mini sub-assemblies in columns: ${miniSubCols.join(', ')}`);
                    }
                } else {
                    console.log(`⚠️ No -000 items found, using default threshold: ${subAssemblyColThreshold}`);
                }
                
                console.log(`\n--- Starting row-by-row parsing ---`);
                
                // Find the hierarchy level column (usually has sequential numbers)

                for (let testCol = 0; testCol < Math.min(5, jsonData[0]?.length || 0); testCol++) {
                    let hasNumbers = 0;
                    for (let testRow = 0; testRow < Math.min(50, jsonData.length); testRow++) {
                        const val = jsonData[testRow]?.[testCol];
                        if (val !== null && val !== undefined && !isNaN(val) && val !== '') {
                            hasNumbers++;
                        }
                    }
                    if (hasNumbers > 10) {
                        hierarchyLevelCol = testCol;
                        console.log(`  → Hierarchy level column detected: ${testCol}`);
                        break;
                    }
                }
                
                let currentMiniSubAssembly = null; // Track mini sub-assemblies within main sub-assemblies
                let miniSubAssemblyCol = -1; // Track the column position of current mini sub-assembly
                
                for (let i = 0; i < jsonData.length; i++) {
                    const row = jsonData[i];
                    if (!row || row.length === 0) continue;

                    let foundPartInRow = false;
                    
                    // Extend scan range if we're in mini sub-assembly context to catch child parts in later columns
                    const scanMaxCol = currentMiniSubAssembly ? Math.min(row.length, 20) : mainDataMaxCol;
                    
                    // Scan columns left-to-right to find THE FIRST part number in this row
                    for (let col = 0; col < scanMaxCol; col++) {
                        if (foundPartInRow) break;
                        
                        const cellValue = row[col] ? row[col].toString().trim() : '';
                        
                        if (cellValue.includes('[') && cellValue.includes(']')) {
                            const match = cellValue.match(componentRegex);
                            
                            if (match && match[1]) {
                                const partNumber = match[1].trim();
                                if (!partNumber) continue;
                                
                                const descMatch = cellValue.match(/\[.*?\]\s*(.*)/);
                                const description = descMatch && descMatch[1] ? descMatch[1].trim() : '';
                                
                                // Reset mini sub-assembly context if we find another -000 item or part at earlier column
                                if (currentMiniSubAssembly) {
                                    // Don't exit if this is the same mini sub-assembly we just entered
                                    if (partNumber === currentMiniSubAssembly) {
                                        console.log(`  ↳ Skipping same mini sub-assembly [${partNumber}] - already in context`);
                                        continue;
                                    }
                                    
                                    // Exit mini sub-assembly context if we find a part at the SAME or EARLIER column
                                    // (Child parts should be in later columns, indented to the right)
                                    if (col <= miniSubAssemblyCol) {
                                        console.log(`  ↳ Exiting mini sub-assembly context [${currentMiniSubAssembly}] - found item at col ${col} (mini was at col ${miniSubAssemblyCol})`);
                                        currentMiniSubAssembly = null;
                                        miniSubAssemblyCol = -1;
                                    } else {
                                        // This part is in a later column (indented), so it's a child of the mini sub-assembly
                                        console.log(`  ↳ Part [${partNumber}] at col ${col} is AFTER mini sub-assy col ${miniSubAssemblyCol} - treating as child part`);
                                    }
                                }
                                
                                // Skip if this is the main assembly, but continue scanning this row
                                if (partNumber === mainAssemblyPartNumber) {
                                    console.log(`  ↳ Skipping main assembly: [${partNumber}] - continuing to scan rest of row`);
                                    continue; // Continue to next column instead of breaking
                                }
                                
                                // Check hierarchy level to determine if this is a sub-assembly or part
                                const hierarchyLevel = hierarchyLevelCol >= 0 ? row[hierarchyLevelCol] : null;
                                const isNumericLevel = hierarchyLevel !== null && hierarchyLevel !== undefined && 
                                                      hierarchyLevel !== '' && !isNaN(hierarchyLevel);
                                
                                console.log(`    Row ${i}, col ${col}: [${partNumber}], hierarchyLevel=${hierarchyLevel}, isNumeric=${isNumericLevel}`);
                                
                                // FIRST CHECK: If ends with -000 in early columns → Main sub-assembly
                                // If ends with -000 in later columns → Mini sub-assembly (counted as part with nested children)
                                if (partNumber.endsWith('-000')) {
                                    if (col <= subAssemblyColThreshold) {
                                        // Main sub-assembly (not counted)
                                        currentSubAssembly = partNumber;
                                        currentSubAssemblyName = description || partNumber;
                                        
                                        if (!newBomHierarchy[currentFullAssembly].subAssemblies[partNumber]) {
                                            newBomHierarchy[currentFullAssembly].subAssemblies[partNumber] = {
                                                partNumber: partNumber,
                                                description: currentSubAssemblyName,
                                                type: 'sub-assembly',
                                                parts: []
                                            };
                                            console.log(`  📂 SUB-ASSEMBLY: [${partNumber}] ${currentSubAssemblyName}`);
                                        }
                                        foundPartInRow = true;
                                        break;
                                    } else {
                                        // Mini sub-assembly (col > threshold) - treat as organizational header (NOT counted as part)
                                        console.log(`  🔷 MINI SUB-ASSEMBLY (col ${col}): [${partNumber}] ${description || partNumber} - NOT counted in parts`);
                                        
                                        // Add as a special entry in sub-assembly (NOT added to bomData/newBomData)
                                        const miniSubEntry = {
                                            partNumber: partNumber,
                                            description: description || '',
                                            isMiniSubAssembly: true, // Special flag
                                            nestedParts: [] // Will collect child parts
                                        };
                                        
                                        if (currentSubAssembly && newBomHierarchy[currentFullAssembly].subAssemblies[currentSubAssembly]) {
                                            newBomHierarchy[currentFullAssembly].subAssemblies[currentSubAssembly].parts.push(miniSubEntry);
                                            console.log(`    ✓ Added mini sub-assembly header: [${partNumber}] to sub-assembly [${currentSubAssembly}] (not counted in parts total)`);
                                        } else {
                                            console.warn(`    ⚠️ No current sub-assembly for mini sub-assembly [${partNumber}]`);
                                        }
                                        
                                        // Set this as the current mini sub-assembly context
                                        currentMiniSubAssembly = partNumber;
                                        currentMiniSubAssemblyName = description || partNumber;
                                        miniSubAssemblyCol = col;
                                        console.log(`  ↳ Entering mini sub-assembly context: [${partNumber}] at col ${col} - continuing to scan row`);
                                        // DON'T break - continue scanning rest of row for child parts
                                        continue;
                                    }
                                }
                                
                                // SECOND CHECK: If in early column, treat as sub-assembly
                                // This catches sub-assemblies like [80-047-03-030] that don't end with -000
                                if (col <= subAssemblyColThreshold) {
                                    currentSubAssembly = partNumber;
                                    currentSubAssemblyName = description || partNumber;
                                    
                                    if (!newBomHierarchy[currentFullAssembly].subAssemblies[partNumber]) {
                                        newBomHierarchy[currentFullAssembly].subAssemblies[partNumber] = {
                                            partNumber: partNumber,
                                            description: currentSubAssemblyName,
                                            type: 'sub-assembly',
                                            parts: []
                                        };
                                        console.log(`  📂 SUB-ASSEMBLY (early column ${col}): [${partNumber}] ${currentSubAssemblyName}`);
                                    }
                                    foundPartInRow = true;
                                    break;
                                }
                                
                                // This is NOT ending with -000, so analyze what comes AFTER it
                                // Two-pass scanning strategy:
                                // Pass 1: Look for "Set" indicator (scan wider range)
                                // Pass 2: Look for quantity (if no "Set" found)
                                let unitIndicator = '';
                                let unitCol = -1;
                                let quantityValue = '';
                                let quantityCol = -1;
                                
                                // Pass 1: Scan for "Set" (check up to 8 cells to catch it in different positions)
                                for (let qCol = col + 1; qCol <= col + 8 && qCol < mainDataMaxCol; qCol++) {
                                    const qVal = row[qCol];
                                    if (qVal !== null && qVal !== undefined && qVal !== '') {
                                        const qStr = qVal.toString().trim().toLowerCase();
                                        if (qStr === 'set') {
                                            unitIndicator = 'set';
                                            unitCol = qCol;
                                            console.log(`    ✓ Row ${i}: [${partNumber}] at col ${col}, found "Set" at col ${qCol}`);
                                            break;
                                        }
                                    }
                                }
                                
                                // Pass 2: Only if no "Set" found, look for quantity or other indicators
                                if (!unitIndicator) {
                                    let foundAnyValue = false;
                                    for (let qCol = col + 1; qCol <= col + 3 && qCol < mainDataMaxCol; qCol++) {
                                        const qVal = row[qCol];
                                        console.log(`      Scanning col ${qCol}: value="${qVal}"`);
                                        
                                        if (qVal !== null && qVal !== undefined && qVal !== '') {
                                            foundAnyValue = true;
                                            const qStr = qVal.toString().trim().toLowerCase();
                                            
                                            // Check if another part number follows
                                            if (qStr.includes('[')) {
                                                console.log(`    → Row ${i}: [${partNumber}] at col ${col}, found another part at col ${qCol}`);
                                                break; // Another part follows, treat current as part
                                            }
                                            
                                            // Store first numeric value as quantity
                                            if (!quantityValue && !isNaN(qVal) && qVal > 0) {
                                                quantityValue = qVal;
                                                quantityCol = qCol;
                                                console.log(`    → Row ${i}: [${partNumber}] at col ${col}, found quantity ${qVal} at col ${qCol}`);
                                                break; // Found quantity, treat as part
                                            }
                                        }
                                    }
                                    
                                    // If NO value found after part number (not Set, not quantity, nothing),
                                    // it's likely a sub-assembly heading (UNLESS we're in mini sub-assembly context)
                                    if (!foundAnyValue) {
                                        // If we're in a mini sub-assembly context, treat this as a child part with quantity 1
                                        if (currentMiniSubAssembly) {
                                            console.log(`    → Row ${i}: [${partNumber}] at col ${col}, no quantity found but in mini sub-assy context - treating as part with qty=1`);
                                            quantityValue = 1; // Default to 1
                                            // Continue to part processing below
                                        } else {
                                            // Not in mini sub-assembly context, so it's a regular sub-assembly
                                            currentSubAssembly = partNumber;
                                            currentSubAssemblyName = description || partNumber;
                                            
                                            if (!newBomHierarchy[currentFullAssembly].subAssemblies[partNumber]) {
                                                newBomHierarchy[currentFullAssembly].subAssemblies[partNumber] = {
                                                    partNumber: partNumber,
                                                    description: currentSubAssemblyName,
                                                    type: 'sub-assembly',
                                                    parts: []
                                                };
                                                console.log(`  📂 SUB-ASSEMBLY (no quantity): [${partNumber}] ${currentSubAssemblyName}`);
                                            }
                                            foundPartInRow = true;
                                            break;
                                        }
                                    }
                                }
                                
                                // If we reach here and quantityValue is still empty but we're in mini sub-assembly context, set it to 1
                                if (!quantityValue && currentMiniSubAssembly) {
                                    quantityValue = 1;
                                }
                                
                                // Determine what we found
                                const nextValue = unitIndicator || quantityValue.toString();
                                const nextCol = unitCol !== -1 ? unitCol : quantityCol;
                                
                                console.log(`    Row ${i}: [${partNumber}] at col ${col}, decision: unit="${unitIndicator}", qty="${quantityValue}", next="${nextValue}" at col ${nextCol}`);
                                
                                // Decision tree (we already checked -000 above):
                                // 1. If has "Set" indicator → Sub-assembly (display-only)
                                // 2. Otherwise → Regular part
                                
                                // Check if this is a sub-assembly (has "Set" indicator)
                                if (unitIndicator === 'set') {
                                    // This is a sub-assembly from sub-assembly column (display-only)
                                    if (!newBomHierarchy[currentFullAssembly].subAssemblies[partNumber]) {
                                        newBomHierarchy[currentFullAssembly].subAssemblies[partNumber] = {
                                            partNumber: partNumber,
                                            description: description || partNumber,
                                            type: 'display-only',
                                            parts: []
                                        };
                                        console.log(`  📋 Sub-assembly (Set): [${partNumber}] ${description || partNumber}`);
                                    }
                                    foundPartInRow = true;
                                    break;
                                }
                                
                                // This is a regular PART
                                // Use quantityValue if found, otherwise default to 1
                                const quantity = quantityValue || 1;
                                
                                console.log(`    → Decision: ends000=false, hasUnitIndicator=false, isPart=true, qty="${quantity}"`);
                                
                                {
                                    
                                    // Skip if no quantity found
                                    if (quantity === 0) {
                                        continue;
                                    }
                                    
                                    // Check for duplicate before adding
                                    const isDuplicate = newBomData.some(p => 
                                        p.partNumber === partNumber && 
                                        p.quantity === quantity && 
                                        p.subAssembly === currentSubAssembly
                                    );
                                    
                                    if (isDuplicate) {
                                        if (newBomData.length <= 20) {
                                            console.log(`    ⚠️ Duplicate skipped: [${partNumber}]`);
                                        }
                                        foundPartInRow = true;
                                        break;
                                    }
                                    
                                    // Make sure we have a sub-assembly to put it under
                                    if (!currentSubAssembly) {
                                        currentSubAssembly = 'misc-parts';
                                        currentSubAssemblyName = 'Miscellaneous Parts';
                                        newBomHierarchy[currentFullAssembly].subAssemblies[currentSubAssembly] = {
                                            partNumber: currentSubAssembly,
                                            description: 'Miscellaneous Parts',
                                            type: 'sub-assembly',
                                            parts: []
                                        };
                                        console.log(`  📂 Created default sub-assembly: Miscellaneous Parts`);
                                    }
                                    
                                    const part = {
                                        id: partIdCounter++,
                                        partNumber: partNumber,
                                        description: description,
                                        quantity: quantity,
                                        assembledQuantity: 0,
                                        status: 'Pending',
                                        fullAssembly: currentFullAssembly,
                                        fullAssemblyName: currentFullAssemblyName,
                                        subAssembly: currentSubAssembly,
                                        subAssemblyName: currentSubAssemblyName,
                                        miniSubAssembly: currentMiniSubAssembly,
                                        miniSubAssemblyName: currentMiniSubAssemblyName,
                                        lastUpdatedBy: '',
                                        lastUpdatedAt: null
                                    };
                                    
                                    newBomData.push(part);
                                    
                                    // If we're inside a mini sub-assembly context, add to its nestedParts
                                    console.log(`    🔍 DEBUG: currentMiniSubAssembly="${currentMiniSubAssembly}", currentSubAssembly="${currentSubAssembly}", partNumber="${partNumber}"`);
                                    
                                    if (currentMiniSubAssembly && newBomHierarchy[currentFullAssembly].subAssemblies[currentSubAssembly]) {
                                        // Find the mini sub-assembly in the parts array
                                        const miniSubAssy = newBomHierarchy[currentFullAssembly].subAssemblies[currentSubAssembly].parts.find(
                                            p => p.partNumber === currentMiniSubAssembly && p.isMiniSubAssembly
                                        );
                                        console.log(`    🔍 DEBUG: miniSubAssy found? ${miniSubAssy ? 'YES' : 'NO'}`);
                                        if (miniSubAssy) {
                                            miniSubAssy.nestedParts.push(part);
                                            console.log(`    🔧 Part #${newBomData.length}: [${partNumber}] Qty: ${quantity} → under mini sub-assy [${currentMiniSubAssembly}] - continuing to scan row`);
                                            // DON'T break - continue scanning rest of row for more child parts
                                            continue;
                                        } else {
                                            // Fallback to regular sub-assembly
                                            newBomHierarchy[currentFullAssembly].subAssemblies[currentSubAssembly].parts.push(part);
                                            console.log(`    🔧 Part #${newBomData.length}: [${partNumber}] Qty: ${quantity} → under [${currentSubAssembly}]`);
                                        }
                                    } else {
                                        newBomHierarchy[currentFullAssembly].subAssemblies[currentSubAssembly].parts.push(part);
                                        console.log(`    🔧 Part #${newBomData.length}: [${partNumber}] Qty: ${quantity} → under [${currentSubAssembly}]`);
                                    }
                                    
                                    // Debug: Check if this part ends with -000 (it shouldn't!)
                                    if (partNumber.endsWith('-000')) {
                                        console.error(`❌ ERROR: Part ending with -000 was added as regular part: [${partNumber}]`);
                                    }
                                    
                                    foundPartInRow = true;
                                    break;
                                }
                            }
                        }
                    }
                }
                
                // Post-processing: Link parts to mini sub-assemblies based on part number patterns
                console.log('\n📊 Post-processing: Linking parts to mini sub-assemblies...');
                Object.keys(newBomHierarchy[currentFullAssembly].subAssemblies).forEach(subAssyKey => {
                    const subAssy = newBomHierarchy[currentFullAssembly].subAssemblies[subAssyKey];
                    
                    // Find all mini sub-assemblies in this sub-assembly
                    const miniSubAssemblies = subAssy.parts.filter(p => p.isMiniSubAssembly);
                    
                    miniSubAssemblies.forEach(miniSub => {
                        console.log(`  🔍 Looking for children of mini sub-assembly [${miniSub.partNumber}]...`);
                        
                        // Find all parts in newBomData that belong to this mini sub-assembly
                        // Pattern: if mini sub is [20-009-01-000], children are [20-009-01-XXX] where XXX != 000
                        const miniSubPrefix = miniSub.partNumber.replace(/-000$/, '-');
                        console.log(`    🔎 Searching for parts starting with: ${miniSubPrefix}`);
                        
                        // Debug: Show some parts from newBomData to verify the pattern
                        const matchingParts = newBomData.filter(p => p.partNumber.startsWith(miniSubPrefix));
                        console.log(`    📋 Found ${matchingParts.length} parts starting with ${miniSubPrefix}:`, 
                                    matchingParts.map(p => p.partNumber).join(', '));
                        
                        newBomData.forEach(part => {
                            // Check if this part belongs to the mini sub-assembly
                            if (part.partNumber.startsWith(miniSubPrefix) && 
                                part.partNumber !== miniSub.partNumber &&
                                !part.partNumber.endsWith('-000')) {
                                
                                // This part belongs to the mini sub-assembly
                                if (!miniSub.nestedParts.find(p => p.partNumber === part.partNumber)) {
                                    miniSub.nestedParts.push(part);
                                    console.log(`    ✓ Linked part [${part.partNumber}] to mini sub-assembly [${miniSub.partNumber}]`);
                                }
                            }
                        });
                        
                        console.log(`  ✓ Mini sub-assembly [${miniSub.partNumber}] has ${miniSub.nestedParts.length} nested parts`);
                    });
                });
                
                // Log sub-assembly summary
                const subCount = Object.keys(newBomHierarchy[currentFullAssembly].subAssemblies).length;
                console.log(`\n✓ Sheet complete: ${subCount} sub-assemblies, ${newBomData.length} total parts`);
                
                // Debug: Show which parts end with -000
                const partsEndingWith000 = newBomData.filter(p => p.partNumber.endsWith('-000'));
                if (partsEndingWith000.length > 0) {
                    console.log(`⚠️ WARNING: Found ${partsEndingWith000.length} parts ending with -000 (should be 0):`);
                    partsEndingWith000.forEach(p => console.log(`  - [${p.partNumber}] ${p.description} (Qty: ${p.quantity})`));
                }
                
                // Debug: Check for parts that should be sub-assemblies
                const suspiciousParts = newBomData.filter(p => 
                    p.description.toLowerCase().includes('packing') || 
                    p.description.toLowerCase().includes('tilt sensor')
                );
                if (suspiciousParts.length > 0) {
                    console.log(`🔍 Suspicious parts that might be sub-assemblies:`);
                    suspiciousParts.forEach(p => console.log(`  - [${p.partNumber}] ${p.description} (Qty: ${p.quantity})`));
                }
                
                console.log('');
            });
            
            bomHierarchy = newBomHierarchy;
            
            // Final summary
            console.log(`\n=== FINAL HIERARCHY ===`);
            Object.keys(bomHierarchy).forEach(mainKey => {
                const main = bomHierarchy[mainKey];
                console.log(`📦 ${main.description}`);
                Object.keys(main.subAssemblies).forEach(subKey => {
                    const sub = main.subAssemblies[subKey];
                    console.log(`  📂 [${sub.partNumber}] ${sub.description} (${sub.parts.length} parts)`);
                });
            });
            
            console.log(`\nTotal parts imported: ${newBomData.length}`);
            return newBomData;
        }

        async function parsePDF(data) {
            const pdf = await pdfjsLib.getDocument({ data }).promise;
            const newBomData = [];
            const newBomHierarchy = {};
            const seenParts = new Set();
            const componentRegex = /\[(.*?)\]/;
            
            console.log('PDF: Starting parse...');
            
            let currentFullAssembly = null;
            let currentSubAssembly = null;
            let mainAssemblyPartNumber = null;
            let allText = '';
            
            // Collect all text from PDF
            for (let pageNum = 1; pageNum <= pdf.numPages; pageNum++) {
                const page = await pdf.getPage(pageNum);
                const textContent = await page.getTextContent();
                textContent.items.forEach(item => {
                    allText += item.str + ' ';
                });
            }
            
            console.log('PDF: Text extracted, length:', allText.length);
            
            // Find main assembly first
            const mainAssemblyMatch = allText.match(/\[(\d+-\d+-\d+-000)\]\s*([^\[\n]+?)(?=\s+\d+\s*Nos|\[|$)/i);
            if (mainAssemblyMatch) {
                mainAssemblyPartNumber = mainAssemblyMatch[1].trim();
                currentFullAssembly = mainAssemblyPartNumber;
                const mainDesc = mainAssemblyMatch[2].trim();
                
                newBomHierarchy[mainAssemblyPartNumber] = {
                    partNumber: mainAssemblyPartNumber,
                    description: mainDesc,
                    type: 'full-assembly',
                    subAssemblies: {}
                };
                console.log(`PDF: Main Assembly: [${mainAssemblyPartNumber}] ${mainDesc}`);
            } else {
                // Default assembly
                currentFullAssembly = 'PDF-Assembly';
                newBomHierarchy[currentFullAssembly] = {
                    partNumber: currentFullAssembly,
                    description: 'PDF Assembly',
                    type: 'full-assembly',
                    subAssemblies: {}
                };
            }
            
            // Parse all parts with Nos
            const patterns = [
                /\[([^\]]+)\]\s*([^\n\r\[]+?)\s+(\d+\.?\d*)\s*Nos/gi,
            ];
            
            for (const pattern of patterns) {
                let match;
                while ((match = pattern.exec(allText)) !== null) {
                    const partNumber = match[1].trim();
                    let description = match[2].trim().replace(/\s+/g, ' ');
                    const quantity = Math.round(parseFloat(match[3]));
                    
                    if (!partNumber || isNaN(quantity) || quantity <= 0 || seenParts.has(partNumber)) {
                        continue;
                    }
                    
                    seenParts.add(partNumber);
                    
                    // Check if it's a sub-assembly or part
                    if (partNumber.endsWith('-000')) {
                        // Skip if it's the main assembly
                        if (partNumber === mainAssemblyPartNumber) {
                            console.log(`PDF: Skipping main assembly [${partNumber}]`);
                            continue;
                        }
                        
                        // It's a sub-assembly
                        currentSubAssembly = partNumber;
                        newBomHierarchy[currentFullAssembly].subAssemblies[partNumber] = {
                            partNumber: partNumber,
                            description: description,
                            type: 'sub-assembly',
                            parts: []
                        };
                        console.log(`PDF: Sub-assembly: [${partNumber}] ${description}`);
                    } else {
                        // Regular part
                        if (!currentSubAssembly) {
                            currentSubAssembly = 'misc-parts';
                            newBomHierarchy[currentFullAssembly].subAssemblies[currentSubAssembly] = {
                                partNumber: currentSubAssembly,
                                description: 'Other Parts',
                                type: 'sub-assembly',
                                parts: []
                            };
                        }
                        
                        const part = {
                            id: partIdCounter++,
                            partNumber: partNumber,
                            description: description,
                            quantity: quantity,
                            assembledQuantity: 0,
                            status: 'Pending',
                            fullAssembly: currentFullAssembly,
                            subAssembly: currentSubAssembly,
                            lastUpdatedBy: '',
                            lastUpdatedAt: null
                        };
                        
                        newBomData.push(part);
                        newBomHierarchy[currentFullAssembly].subAssemblies[currentSubAssembly].parts.push(part);
                    }
                }
            }
            
            bomHierarchy = newBomHierarchy;
            console.log(`PDF: Found ${newBomData.length} parts in hierarchy`);
            
            return newBomData;
        }

        function renderTable(data) {
            renderHierarchicalTable();
        }

        function renderHierarchicalTable() {
            const tbody = document.getElementById('bom-table-body');
            tbody.innerHTML = '';

            console.log('Rendering hierarchy...', Object.keys(bomHierarchy).length, 'main assemblies');

            if (Object.keys(bomHierarchy).length === 0) {
                tbody.innerHTML = `
                    <tr>
                        <td colspan="5" class="empty-state">
                            <div>🔍</div>
                            <p>No parts found. Please upload a BOM file.</p>
                        </td>
                    </tr>`;
                return;
            }

            // Apply filters
            const searchTerm = document.getElementById('search-input').value.toLowerCase().trim();
            const statusFilter = currentFilter;
            
            // Determine what we're searching for
            let searchingForSubAssembly = false;
            let searchingForPart = false;
            let matchingSubAssemblies = new Set();
            let subAssembliesWithMatchingParts = new Set();
            let mainAssembliesWithMatches = new Set();
            
            if (searchTerm) {
                // Check if search term matches any sub-assembly
                Object.keys(bomHierarchy).forEach(mainKey => {
                    Object.keys(bomHierarchy[mainKey].subAssemblies).forEach(subKey => {
                        const subAssembly = bomHierarchy[mainKey].subAssemblies[subKey];
                        if (subAssembly.partNumber.toLowerCase().includes(searchTerm) ||
                            subAssembly.description.toLowerCase().includes(searchTerm)) {
                            searchingForSubAssembly = true;
                            matchingSubAssemblies.add(`${mainKey}_${subKey}`);
                            mainAssembliesWithMatches.add(mainKey);
                        }
                        
                        // Check if any parts match
                        const hasMatchingParts = subAssembly.parts.some(part =>
                            part.partNumber.toLowerCase().includes(searchTerm) ||
                            part.description.toLowerCase().includes(searchTerm)
                        );
                        
                        if (hasMatchingParts) {
                            searchingForPart = true;
                            subAssembliesWithMatchingParts.add(`${mainKey}_${subKey}`);
                            mainAssembliesWithMatches.add(mainKey);
                        }
                    });
                });
                
                // Auto-expand main assemblies that have matching sub-assemblies or parts
                mainAssembliesWithMatches.forEach(mainKey => {
                    expandedSections.add(mainKey);
                });
            }

            // Render each main assembly
            Object.keys(bomHierarchy).forEach(mainAssemblyKey => {
                const mainAssembly = bomHierarchy[mainAssemblyKey];
                
                // Skip main assemblies that don't have matches when searching
                if (searchTerm && !mainAssembliesWithMatches.has(mainAssemblyKey)) {
                    return;
                }
                
                // Check if this main assembly has any parts matching the status filter
                const hasMatchingStatusInMainAssembly = Object.keys(mainAssembly.subAssemblies).some(subKey => {
                    const subAssembly = mainAssembly.subAssemblies[subKey];
                    return subAssembly.parts.some(part => {
                        if (statusFilter === 'all') return true;
                        if (statusFilter === 'assembled') return part.status === 'Assembled';
                        if (statusFilter === 'pending') return part.status === 'Pending';
                        return false;
                    });
                });
                
                // Skip main assemblies that don't have any parts matching the status filter
                if (!hasMatchingStatusInMainAssembly) {
                    return;
                }
                
                // Check if expanded AFTER auto-expansion logic
                const isExpanded = expandedSections.has(mainAssemblyKey);
                
                console.log(`Main Assembly: ${mainAssemblyKey}, Sub-assemblies:`, Object.keys(mainAssembly.subAssemblies).length);
                
                // Calculate main assembly progress
                let totalParts = 0;
                let assembledParts = 0;
                Object.keys(mainAssembly.subAssemblies).forEach(subKey => {
                    const subAssembly = mainAssembly.subAssemblies[subKey];
                    totalParts += subAssembly.parts.length;
                    assembledParts += subAssembly.parts.filter(p => p.status === 'Assembled').length;
                });
                const mainProgress = totalParts > 0 ? Math.round((assembledParts / totalParts) * 100) : 0;
                
                // Main Assembly Row
                const mainRow = tbody.insertRow();
                mainRow.className = 'assembly-row';
                mainRow.onclick = () => toggleSection(mainAssemblyKey);
                mainRow.innerHTML = `
                    <td colspan="5">
                        <span class="expand-icon ${isExpanded ? 'expanded' : ''}">▶</span>
                        📦 <strong>${mainAssembly.description || mainAssemblyKey}</strong>
                        <span class="progress-indicator">(${mainProgress}% - ${assembledParts}/${totalParts} parts, ${Object.keys(mainAssembly.subAssemblies).length} sub-assemblies)</span>
                    </td>
                `;
                
                // Render sub-assemblies if expanded
                if (isExpanded) {
                    console.log(`  Rendering ${Object.keys(mainAssembly.subAssemblies).length} sub-assemblies`);
                    
                    Object.keys(mainAssembly.subAssemblies).forEach(subAssemblyKey => {
                        const subAssembly = mainAssembly.subAssemblies[subAssemblyKey];
                        const subSectionKey = `${mainAssemblyKey}_${subAssemblyKey}`;
                        
                        // Check if this sub-assembly has any parts matching the status filter
                        const hasMatchingStatusParts = subAssembly.parts.some(part => {
                            if (statusFilter === 'all') return true;
                            if (statusFilter === 'assembled') return part.status === 'Assembled';
                            if (statusFilter === 'pending') return part.status === 'Pending';
                            return false;
                        });
                        
                        // Skip sub-assemblies that don't have any parts matching the status filter
                        if (!hasMatchingStatusParts) {
                            return;
                        }
                        
                        // Filter sub-assemblies based on search - show if matches OR contains matching parts
                        if (searchTerm) {
                            const subAssemblyMatches = matchingSubAssemblies.has(subSectionKey);
                            const hasMatchingParts = subAssembliesWithMatchingParts.has(subSectionKey);
                            
                            if (!subAssemblyMatches && !hasMatchingParts) {
                                return; // Skip this sub-assembly if it doesn't match and has no matching parts
                            }
                            
                            // Auto-expand matching sub-assemblies or those with matching parts
                            if (subAssemblyMatches || hasMatchingParts) {
                                expandedSections.add(subSectionKey);
                            }
                        }
                        
                        // Check if expanded AFTER auto-expansion logic
                        const isSubExpanded = expandedSections.has(subSectionKey);
                        
                        console.log(`    Sub-assembly: [${subAssemblyKey}] ${subAssembly.description}, ${subAssembly.parts.length} parts`);
                        
                        // Calculate sub-assembly progress
                        const subTotalParts = subAssembly.parts.length;
                        const subAssembledParts = subAssembly.parts.filter(p => p.status === 'Assembled').length;
                        const subProgress = subTotalParts > 0 ? Math.round((subAssembledParts / subTotalParts) * 100) : 0;
                        
                        // Determine if this sub-assembly should be highlighted
                        const isHighlighted = searchingForPart && subAssembliesWithMatchingParts.has(subSectionKey);
                        
                        // Sub-Assembly Row
                        const subRow = tbody.insertRow();
                        subRow.className = 'sub-assembly-row' + (isHighlighted ? ' highlighted-sub-assembly' : '');
                        
                        // Only make it clickable if it has parts
                        if (subTotalParts > 0) {
                            subRow.onclick = (e) => {
                                e.stopPropagation();
                                toggleSection(subSectionKey, e);
                            };
                            subRow.style.cursor = 'pointer';
                        } else {
                            subRow.style.cursor = 'default';
                        }
                        
                        subRow.innerHTML = `
                            <td colspan="5">
                                ${subTotalParts > 0 ? `<span class="expand-icon ${isSubExpanded ? 'expanded' : ''}">▶</span>` : '<span style="margin-right: 24px;"></span>'}
                                📂 <strong>[${subAssembly.partNumber}] ${subAssembly.description}</strong>
                                ${subTotalParts > 0 ? `<span class="progress-indicator">(${subProgress}% - ${subAssembledParts}/${subTotalParts} parts)</span>` : '<span class="progress-indicator">(Set - No individual parts)</span>'}
                            </td>
                        `;
                        
                        // Render parts if sub-assembly is expanded
                        if (isSubExpanded) {
                            console.log(`      Rendering ${subAssembly.parts.length} parts`);
                            
                            // Check if we're searching for this specific sub-assembly
                            const searchingForThisSubAssembly = searchTerm && matchingSubAssemblies.has(subSectionKey);
                            
                            subAssembly.parts.forEach(part => {
                                // Apply filters
                                // If searching for the sub-assembly itself, show all its parts
                                // Otherwise, filter parts by search term
                                const matchesSearch = searchTerm === '' || 
                                    searchingForThisSubAssembly ||
                                    part.partNumber.toLowerCase().includes(searchTerm) ||
                                    part.description.toLowerCase().includes(searchTerm);
                                
                                const matchesStatus = statusFilter === 'all' ||
                                    (statusFilter === 'assembled' && part.status === 'Assembled') ||
                                    (statusFilter === 'pending' && part.status === 'Pending');
                                
                                if (!matchesSearch || !matchesStatus) return;
                                
                                // Check if this is a mini sub-assembly
                                if (part.isMiniSubAssembly) {
                                    // Render mini sub-assembly header with expand/collapse
                                    const miniSubKey = `${subSectionKey}_mini_${part.partNumber}`;
                                    const isMiniExpanded = expandedSections.has(miniSubKey);
                                    const miniSubTotalParts = part.nestedParts ? part.nestedParts.length : 0;
                                    
                                    console.log(`  🔷 Rendering mini sub-assembly [${part.partNumber}], nestedParts count: ${miniSubTotalParts}`);
                                    
                                    const miniSubRow = tbody.insertRow();
                                    miniSubRow.className = 'mini-subassembly-row';
                                    miniSubRow.style.backgroundColor = '#fff8dc';
                                    miniSubRow.style.fontWeight = 'bold';
                                    miniSubRow.style.cursor = miniSubTotalParts > 0 ? 'pointer' : 'default';
                                    
                                    miniSubRow.onclick = function(e) {
                                        if (miniSubTotalParts > 0) {
                                            if (expandedSections.has(miniSubKey)) {
                                                expandedSections.delete(miniSubKey);
                                            } else {
                                                expandedSections.add(miniSubKey);
                                            }
                                            renderHierarchicalTable();
                                        }
                                    };
                                    
                                    miniSubRow.innerHTML = `
                                        <td colspan="2">
                                            ${miniSubTotalParts > 0 ? `<span class="expand-icon ${isMiniExpanded ? 'expanded' : ''}">▶</span>` : '<span style="margin-left: 24px;"></span>'}
                                            🔷 ${part.partNumber} - ${part.description}
                                        </td>
                                        <td>1</td>
                                        <td>-</td>
                                        <td>
                                            <span style="color: #666; font-size: 0.9em;">Mini Sub-Assembly</span>
                                        </td>
                                    `;
                                    
                                    // Render nested parts if expanded
                                    if (isMiniExpanded && part.nestedParts && part.nestedParts.length > 0) {
                                        part.nestedParts.forEach(nestedPart => {
                                            const nestedMatchesSearch = searchTerm === '' || 
                                                nestedPart.partNumber.toLowerCase().includes(searchTerm) ||
                                                nestedPart.description.toLowerCase().includes(searchTerm);
                                            
                                            const nestedMatchesStatus = statusFilter === 'all' ||
                                                (statusFilter === 'assembled' && nestedPart.status === 'Assembled') ||
                                                (statusFilter === 'pending' && nestedPart.status === 'Pending');
                                            
                                            if (!nestedMatchesSearch || !nestedMatchesStatus) return;
                                            
                                            const nestedRow = tbody.insertRow();
                                            nestedRow.className = 'part-row nested-part-row';
                                            nestedRow.style.paddingLeft = '40px';
                                            nestedRow.setAttribute('data-id', nestedPart.id);
                                            
                                            const assembledQtyClass = nestedPart.assembledQuantity > 0 ? 'assembled-qty' : '';
                                            const dropdownArrow = nestedPart.quantity > 1 ? 
                                                '<span style="font-size: 0.8em; color: #999;">▼</span>' : '';
                                            
                                            nestedRow.innerHTML = `
                                                <td style="padding-left: 40px;">${nestedPart.partNumber}</td>
                                                <td>${nestedPart.description}</td>
                                                <td class="quantity-cell" onclick="openQuantityDropdown(${nestedPart.id}, event)">
                                                    <div class="quantity-display">
                                                        ${nestedPart.quantity}
                                                        ${dropdownArrow}
                                                    </div>
                                                    ${nestedPart.quantity > 1 ? `
                                                    <div class="quantity-dropdown" id="dropdown-${nestedPart.id}">
                                                        ${generateQuantityOptions(nestedPart.quantity, nestedPart.assembledQuantity)}
                                                    </div>
                                                    ` : ''}
                                                </td>
                                                <td class="${assembledQtyClass}">${nestedPart.assembledQuantity}</td>
                                                <td>
                                                    <button class="status-btn status-${nestedPart.status.toLowerCase()}" 
                                                            onclick="toggleStatus(${nestedPart.id}, event)">
                                                        ${nestedPart.status === 'Assembled' ? '✓' : '⏳'} ${nestedPart.status}
                                                    </button>
                                                </td>
                                            `;
                                        });
                                    }
                                    return; // Skip regular part rendering for mini sub-assemblies
                                }
                                
                                // Regular part rendering
                                const partRow = tbody.insertRow();
                                partRow.className = 'part-row';
                                partRow.setAttribute('data-id', part.id);
                                
                                const assembledQtyClass = part.assembledQuantity > 0 ? 'assembled-qty' : '';
                                const dropdownArrow = part.quantity > 1 ? 
                                    '<span style="font-size: 0.8em; color: #999;">▼</span>' : '';
                                
                                partRow.innerHTML = `
                                    <td>${part.partNumber}</td>
                                    <td>${part.description}</td>
                                    <td class="quantity-cell" onclick="openQuantityDropdown(${part.id}, event)">
                                        <div class="quantity-display">
                                            ${part.quantity}
                                            ${dropdownArrow}
                                        </div>
                                        ${part.quantity > 1 ? `
                                        <div class="quantity-dropdown" id="dropdown-${part.id}">
                                            ${generateQuantityOptions(part.quantity, part.assembledQuantity)}
                                        </div>
                                        ` : ''}
                                    </td>
                                    <td class="${assembledQtyClass}">${part.assembledQuantity}</td>
                                    <td>
                                        <button class="status-btn status-${part.status.toLowerCase()}" 
                                                onclick="toggleStatus(${part.id}, event)">
                                            ${part.status === 'Assembled' ? '✓' : '⏳'} ${part.status}
                                        </button>
                                    </td>
                                `;
                            });
                        }
                    });
                }
            });

            updateProgress(bomData);
            console.log('Rendering complete');
        }

        function toggleSection(sectionKey, event) {
            if (event) event.stopPropagation();
            
            if (expandedSections.has(sectionKey)) {
                expandedSections.delete(sectionKey);
                console.log('Collapsed:', sectionKey);
            } else {
                expandedSections.add(sectionKey);
                console.log('Expanded:', sectionKey);
            }
            saveToLocalStorage();
            renderHierarchicalTable();
        }

        function generateQuantityOptions(totalQuantity, assembledQuantity) {
            let options = '';
            for (let i = 1; i <= totalQuantity; i++) {
                const selected = i === assembledQuantity ? 'selected' : '';
                options += `<div class="quantity-option ${selected}" onclick="selectQuantity(${i}, event)">${i}</div>`;
            }
            return options;
        }

        function openQuantityDropdown(id, event) {
            event.stopPropagation();
            
            // Close any currently open dropdown
            closeDropdown();
            
            const dropdown = document.getElementById(`dropdown-${id}`);
            if (dropdown) {
                dropdown.style.display = 'block';
                activeDropdown = id;
            }
        }

        function selectQuantity(quantity, event) {
            event.stopPropagation();
            
            const partId = activeDropdown;
            const part = bomData.find(p => p.id === partId);
            
            if (part) {
                const oldStatus = part.status;
                const oldQty = part.assembledQuantity;
                
                part.assembledQuantity = quantity;
                
                if (quantity === part.quantity) {
                    part.status = 'Assembled';
                } else {
                    part.status = 'Pending';
                }
                
                part.lastUpdatedBy = getCurrentUserDisplayName();
                part.lastUpdatedAt = new Date().toISOString();
                
                closeDropdown();
                saveToLocalStorage();
                
                if (isLoggedIn() && currentFileHash) {
                    pushPartUpdate(part, currentFileHash);
                    pushProgressLog(currentFileHash, part.partNumber, part.subAssembly, oldStatus, part.status, oldQty, part.assembledQuantity);
                }
                
                renderHierarchicalTable();
                
                showToast(`Updated ${part.partNumber}: ${quantity}/${part.quantity} assembled`, 'success');
            }
        }

        function toggleStatus(id) {
            const part = bomData.find(p => p.id === id);
            if (part) {
                const oldStatus = part.status;
                const oldQty = part.assembledQuantity;
                
                if (part.status === 'Assembled') {
                    part.status = 'Pending';
                    part.assembledQuantity = 0;
                } else {
                    part.status = 'Assembled';
                    part.assembledQuantity = part.quantity;
                }
                
                part.lastUpdatedBy = getCurrentUserDisplayName();
                part.lastUpdatedAt = new Date().toISOString();
                
                saveToLocalStorage();
                
                if (isLoggedIn() && currentFileHash) {
                    pushPartUpdate(part, currentFileHash);
                    pushProgressLog(currentFileHash, part.partNumber, part.subAssembly, oldStatus, part.status, oldQty, part.assembledQuantity);
                }
                
                renderHierarchicalTable();
                showToast(`Part ${part.partNumber} marked as ${part.status}`, 'success');
            }
        }

        function resetAllStatus() {
            if (bomData.length === 0) return;
            
            if (confirm('Are you sure you want to reset all part statuses to "Pending" and clear assembled quantities?')) {
                bomData.forEach(part => {
                    part.status = 'Pending';
                    part.assembledQuantity = 0;
                });
                saveToLocalStorage(); // Save changes
                currentFilter = 'all';
                document.getElementById('filter-select').value = 'all';
                renderHierarchicalTable(); // Re-render
                showToast('All part statuses and quantities have been reset', 'success');
            }
        }

        function clearAllStorage() {
            // First confirmation
            if (!confirm('⚠️ WARNING: This will delete ALL saved BOM data from storage!\n\nThis includes data for all machines/files you\'ve worked on.\n\nAre you sure you want to continue?')) {
                return;
            }
            
            // Second confirmation
            if (!confirm('❗ FINAL CONFIRMATION\n\nThis action CANNOT be undone!\n\nAll your assembly progress for ALL files will be permanently deleted.\n\nClick OK to proceed with deletion.')) {
                return;
            }
            
            // Clear all BOM Tracker data from localStorage
            let deletedCount = 0;
            const keysToDelete = [];
            
            for (let i = 0; i < localStorage.length; i++) {
                const key = localStorage.key(i);
                if (key && key.startsWith('bomTracker_')) {
                    keysToDelete.push(key);
                }
            }
            
            keysToDelete.forEach(key => {
                localStorage.removeItem(key);
                deletedCount++;
            });
            
            // Clear current session data
            bomData = [];
            bomHierarchy = {};
            partIdCounter = 0;
            expandedSections.clear();
            currentFileHash = '';
            currentFilter = 'all';
            
            // Reset UI
            document.getElementById('filter-select').value = 'all';
            document.getElementById('search-input').value = '';
            document.getElementById('search-input').disabled = true;
            document.getElementById('export-btn').disabled = true;
            document.getElementById('export-assembled-btn').disabled = true;
            document.getElementById('export-pending-btn').disabled = true;
            document.getElementById('export-changes-btn').disabled = true;
            document.getElementById('filter-select').disabled = true;
            document.getElementById('reset-btn').disabled = true;
            document.getElementById('consolidated-export-btn').disabled = true;
            document.getElementById('quick-share-btn').disabled = true;
            document.getElementById('export-snapshot-btn').disabled = true;
            document.getElementById('import-progress-btn').disabled = true;
            
            const tbody = document.getElementById('bom-table-body');
            tbody.innerHTML = `
                <tr>
                    <td colspan="5" class="empty-state">
                        <div>🗑️</div>
                        <p>Storage cleared successfully. ${deletedCount} file(s) deleted.</p>
                        <p>Please upload a BOM file to begin tracking.</p>
                    </td>
                </tr>`;
            
            updateProgress([]);
            showToast(`Storage cleared! ${deletedCount} file(s) deleted from browser storage.`, 'success');
        }

        function applyFilter() {
            currentFilter = document.getElementById('filter-select').value;
            renderHierarchicalTable();
        }

        function getFilteredData() {
            const searchTerm = document.getElementById('search-input').value.toLowerCase();
            let filtered = bomData.filter(part => 
                part.partNumber.toLowerCase().includes(searchTerm) ||
                part.description.toLowerCase().includes(searchTerm)
            );

            // Apply status filter
            if (currentFilter === 'assembled') {
                filtered = filtered.filter(part => part.status === 'Assembled');
            } else if (currentFilter === 'pending') {
                filtered = filtered.filter(part => part.status === 'Pending');
            }

            return filtered;
        }

        function searchParts() {
            const searchInput = document.getElementById('search-input');
            const clearBtn = document.getElementById('clear-search-btn');
            
            // Show/hide clear button based on search input
            if (searchInput.value.trim()) {
                clearBtn.classList.add('visible');
            } else {
                clearBtn.classList.remove('visible');
            }
            
            applyFilter(); // Use the new filter function
        }
        
        function clearSearch() {
            const searchInput = document.getElementById('search-input');
            const clearBtn = document.getElementById('clear-search-btn');
            
            searchInput.value = '';
            clearBtn.classList.remove('visible');
            
            // Re-render to show all items
            applyFilter();
        }

        function updateProgress(data) {
            if (data.length === 0) {
                document.getElementById('overall-progress-text').textContent = '0%';
                document.getElementById('progress-bar').style.width = '0%';
                document.getElementById('total-parts-count').textContent = '0';
                document.getElementById('assembled-parts-count').textContent = '0';
                document.getElementById('pending-parts-count').textContent = '0';
                document.getElementById('total-quantity').textContent = '0';
                document.getElementById('assembled-quantity').textContent = '0';
                document.getElementById('progress-details').textContent = '';
                return;
            }

            const totalUniqueParts = data.length;
            const assembledParts = data.filter(p => p.status === 'Assembled').length;
            const pendingParts = totalUniqueParts - assembledParts;
            const totalQuantity = data.reduce((sum, part) => sum + part.quantity, 0);
            const assembledQuantity = data.reduce((sum, part) => sum + part.assembledQuantity, 0);
            
            const percentage = totalQuantity > 0 ? ((assembledQuantity / totalQuantity) * 100).toFixed(1) : 0;

            document.getElementById('overall-progress-text').textContent = `${percentage}%`;
            document.getElementById('progress-bar').style.width = `${percentage}%`;
            document.getElementById('progress-bar').textContent = percentage > 0 ? `${percentage}%` : '';
            document.getElementById('total-parts-count').textContent = totalUniqueParts;
            document.getElementById('assembled-parts-count').textContent = assembledParts;
            document.getElementById('pending-parts-count').textContent = pendingParts;
            document.getElementById('total-quantity').textContent = totalQuantity;
            document.getElementById('assembled-quantity').textContent = assembledQuantity;
            
            document.getElementById('progress-details').textContent = 
                `(${assembledQuantity} of ${totalQuantity} units completed)`;
        }

        document.getElementById('file-upload').addEventListener('change', async (event) => {
            const file = event.target.files[0];
            if (!file) return;

            // Save old data before clearing
            const oldBomData = [...bomData];
            
            // Clear data structures for new file
            bomData = [];
            bomHierarchy = {};
            partIdCounter = 0;
            expandedSections.clear();
            currentFilter = 'all';
            document.getElementById('filter-select').value = 'all';
            document.getElementById('search-input').value = '';

            document.getElementById('search-input').disabled = true; 
            document.getElementById('export-btn').disabled = true;
            document.getElementById('export-assembled-btn').disabled = true;
            document.getElementById('export-pending-btn').disabled = true;
            document.getElementById('export-changes-btn').disabled = true;
            document.getElementById('filter-select').disabled = true;
            document.getElementById('reset-btn').disabled = true;
            document.getElementById('consolidated-export-btn').disabled = true;
            document.getElementById('quick-share-btn').disabled = true;
            document.getElementById('export-snapshot-btn').disabled = true;
            document.getElementById('import-progress-btn').disabled = true;

            const uploadBtn = document.querySelector('.file-upload-btn');
            const originalText = uploadBtn.innerHTML;
            uploadBtn.innerHTML = '<span class="loading"></span> Processing...';

            try {
                const fileExtension = file.name.split('.').pop().toLowerCase();
                let parsedData = [];

                console.log(`\n==========================================`);
                console.log(`Loading new file: ${file.name}`);
                console.log(`==========================================\n`);

                if (fileExtension === 'csv') {
                    const text = await readFileAsText(file);
                    parsedData = parseCSV(text);
                } else if (fileExtension === 'xlsx') {
                    const arrayBuffer = await readFileAsArrayBuffer(file);
                    parsedData = parseXLSX(arrayBuffer);
                } else if (fileExtension === 'pdf') {
                    const arrayBuffer = await readFileAsArrayBuffer(file);
                    parsedData = await parsePDF(arrayBuffer);
                } else {
                    throw new Error('Unsupported file format');
                }

                if (parsedData.length > 0) {
                    // Generate hash for this file structure
                    const fileHash = generateFileHash(parsedData);
                    console.log(`File hash: ${fileHash}`);
                    
                    // Try to load saved data for this file
                    const savedFileData = localStorage.getItem(`bomTracker_${fileHash}`);
                    if (savedFileData) {
                        console.log('Found saved data for this file, restoring...');
                        try {
                            const saved = JSON.parse(savedFileData);
                            // Merge saved assembled quantities with new parsed data
                            parsedData.forEach(newPart => {
                                const savedPart = saved.bomData.find(old => 
                                    old.partNumber === newPart.partNumber && 
                                    old.subAssembly === newPart.subAssembly
                                );
                                if (savedPart) {
                                    newPart.assembledQuantity = savedPart.assembledQuantity;
                                    newPart.status = savedPart.status;
                                    console.log(`Restored ${newPart.partNumber}: ${newPart.assembledQuantity}/${newPart.quantity}`);
                                }
                            });
                        } catch (e) {
                            console.error('Error loading saved file data:', e);
                        }
                    }
                    
                    currentFileHash = fileHash;
                    bomData = parsedData;
                    saveToLocalStorage(); // Save immediately after loading
                    
                    if (isLoggedIn()) {
                        pushBomUpload(parsedData, bomHierarchy, file.name);
                    }
                    
                    renderHierarchicalTable();
                    document.getElementById('search-input').disabled = false;
                    document.getElementById('export-btn').disabled = false;
                    document.getElementById('export-assembled-btn').disabled = false;
                    document.getElementById('export-pending-btn').disabled = false;
                    document.getElementById('export-changes-btn').disabled = false;
                    document.getElementById('filter-select').disabled = false;
                    document.getElementById('reset-btn').disabled = false;
                    document.getElementById('consolidated-export-btn').disabled = false;
                    document.getElementById('quick-share-btn').disabled = false;
                    document.getElementById('export-snapshot-btn').disabled = false;
                    document.getElementById('import-progress-btn').disabled = false;
                    showToast(`Successfully loaded ${bomData.length} parts from ${file.name}`, 'success');
                } else {
                    throw new Error('No valid part data found in the file');
                }
            } catch (error) {
                console.error('Error processing file:', error);
                showToast(`Error processing file: ${error.message}`, 'error');
                document.getElementById('bom-table-body').innerHTML = `
                    <tr>
                        <td colspan="5" class="empty-state">
                            <div>❌</div>
                            <p>Failed to load data. Please ensure the file is correctly formatted.</p>
                        </td>
                    </tr>`;
                updateProgress([]);
            } finally {
                uploadBtn.innerHTML = originalText;
            }
        });

        function readFileAsText(file) {
            return new Promise((resolve, reject) => {
                const reader = new FileReader();
                reader.onload = (e) => resolve(e.target.result);
                reader.onerror = (e) => reject(e);
                reader.readAsText(file);
            });
        }

        function readFileAsArrayBuffer(file) {
            return new Promise((resolve, reject) => {
                const reader = new FileReader();
                reader.onload = (e) => resolve(e.target.result);
                reader.onerror = (e) => reject(e);
                reader.readAsArrayBuffer(file);
            });
        }

        function exportBOM(filterType = 'all') {
            if (bomData.length === 0) {
                showToast("No data to export.", 'error');
                return;
            }

            // Get current date and time
            const now = new Date();
            const dateStr = now.toLocaleDateString('en-GB'); // DD/MM/YYYY
            const timeStr = now.toLocaleTimeString('en-GB'); // HH:MM:SS
            
            // Filter data based on filterType
            let filteredData = bomData;
            if (filterType === 'assembled') {
                filteredData = bomData.filter(part => part.status === 'Assembled');
            } else if (filterType === 'pending') {
                filteredData = bomData.filter(part => part.status === 'Pending');
            }
            
            if (filteredData.length === 0) {
                showToast(`No ${filterType} parts to export.`, 'error');
                return;
            }
            
            // Create HTML table with styling
            let htmlContent = `
                <html>
                <head>
                    <meta charset="utf-8">
                    <style>
                        table { border-collapse: collapse; width: 100%; font-family: Arial, sans-serif; }
                        th, td { border: 1px solid #ddd; padding: 8px; text-align: left; }
                        th { background-color: #4472C4; color: white; font-weight: bold; }
                        .header-row { background-color: #f2f2f2; font-weight: bold; }
                        .green-cell { background-color: #C6EFCE; color: #006100; }
                        .yellow-cell { background-color: #FFEB9C; color: #9C6500; }
                        .green-row td { background-color: #C6EFCE; color: #006100; }
                        .yellow-row td { background-color: #FFEB9C; color: #9C6500; }
                    </style>
                </head>
                <body>
                    <h2>BOM Assembly Status Report</h2>
                    <p>Generated on: ${dateStr} at ${timeStr}</p>
                    <p>Filter: ${filterType.charAt(0).toUpperCase() + filterType.slice(1)}</p>
                    <table>
                        <thead>
                            <tr>
                                <th>Sub_Assembly</th>
                                <th>Part_Number</th>
                                <th>Description</th>
                                <th>Quantity_Required</th>
                                <th>Assembled_Quantity</th>
                                <th>Assembly_Status</th>
                            </tr>
                        </thead>
                        <tbody>`;
            
            filteredData.forEach(part => {
                const subAssembly = part.subAssembly || 'N/A';
                const qtyRequired = part.quantity;
                const assembledQty = part.assembledQuantity;
                const isFullyAssembled = assembledQty >= qtyRequired && qtyRequired > 0;
                const isPartiallyAssembled = assembledQty > 0 && !isFullyAssembled;
                
                // For "Export All", color only assembled quantity cell
                if (filterType === 'all') {
                    const assembledQtyClass = isFullyAssembled ? 'green-cell' : 'yellow-cell';
                    htmlContent += `
                        <tr>
                            <td>${subAssembly}</td>
                            <td>${part.partNumber}</td>
                            <td>${part.description}</td>
                            <td>${qtyRequired}</td>
                            <td class="${assembledQtyClass}">${assembledQty}</td>
                            <td>${part.status}</td>
                        </tr>`;
                } else if (filterType === 'assembled') {
                    // For assembled exports: green if fully assembled, yellow if partial
                    const rowClass = isFullyAssembled ? 'green-row' : 'yellow-row';
                    htmlContent += `
                        <tr class="${rowClass}">
                            <td>${subAssembly}</td>
                            <td>${part.partNumber}</td>
                            <td>${part.description}</td>
                            <td>${qtyRequired}</td>
                            <td>${assembledQty}</td>
                            <td>${part.status}</td>
                        </tr>`;
                } else {
                    // For pending exports: yellow ONLY if partially assembled (e.g., 4/8), no color if not started (0/8)
                    const rowClass = isPartiallyAssembled ? 'yellow-row' : '';
                    htmlContent += `
                        <tr class="${rowClass}">
                            <td>${subAssembly}</td>
                            <td>${part.partNumber}</td>
                            <td>${part.description}</td>
                            <td>${qtyRequired}</td>
                            <td>${assembledQty}</td>
                            <td>${part.status}</td>
                        </tr>`;
                }
            });
            
            htmlContent += `
                        </tbody>
                    </table>
                </body>
                </html>`;
            
            // Create blob and download as .xls (HTML format that Excel can open)
            const blob = new Blob([htmlContent], { type: 'application/vnd.ms-excel' });
            const url = URL.createObjectURL(blob);
            const link = document.createElement('a');
            link.setAttribute('href', url);
            link.setAttribute('download', `BOM_Status_${filterType}_${now.toISOString().split('T')[0]}.xls`);
            link.style.visibility = 'hidden';
            document.body.appendChild(link);
            link.click();
            document.body.removeChild(link);
            URL.revokeObjectURL(url);
            
            showToast(`${filteredData.length} ${filterType} parts exported successfully!`, 'success');
        }

        function exportChanges() {
            if (bomData.length === 0) {
                showToast("No data to export.", 'error');
                return;
            }

            // Create workbook and worksheet
            const wb = XLSX.utils.book_new();
            
            // Prepare summary data
            const totalParts = bomData.length;
            const assembledParts = bomData.filter(p => p.status === 'Assembled').length;
            const pendingParts = totalParts - assembledParts;
            const totalQuantity = bomData.reduce((sum, part) => sum + part.quantity, 0);
            const assembledQuantity = bomData.reduce((sum, part) => sum + part.assembledQuantity, 0);
            const pendingQuantity = totalQuantity - assembledQuantity;
            const percentage = ((assembledQuantity / totalQuantity) * 100).toFixed(1);

            // Summary sheet
            const summaryData = [
                ['BOM Assembly Progress Report'],
                ['Generated:', new Date().toLocaleString()],
                [''],
                ['Overall Progress', `${percentage}%`],
                [''],
                ['Summary', 'Count', 'Quantity'],
                ['Total Parts', totalParts, totalQuantity],
                ['Assembled Parts', assembledParts, assembledQuantity],
                ['Pending Parts', pendingParts, pendingQuantity],
                [''],
            ];

            const wsSummary = XLSX.utils.aoa_to_sheet(summaryData);
            XLSX.utils.book_append_sheet(wb, wsSummary, 'Summary');

            // Parts details sheet
            const partsData = [
                ['Part Number', 'Description', 'Qty Required', 'Assembled Qty', 'Remaining Qty', 'Status', 'Progress %']
            ];

            bomData.forEach(part => {
                const remainingQty = part.quantity - part.assembledQuantity;
                const partProgress = ((part.assembledQuantity / part.quantity) * 100).toFixed(0);
                partsData.push([
                    part.partNumber,
                    part.description,
                    part.quantity,
                    part.assembledQuantity,
                    remainingQty,
                    part.status,
                    `${partProgress}%`
                ]);
            });

            const wsDetails = XLSX.utils.aoa_to_sheet(partsData);
            XLSX.utils.book_append_sheet(wb, wsDetails, 'Parts Details');

            // Assembled parts sheet
            const assembledData = [
                ['Part Number', 'Description', 'Quantity Assembled']
            ];

            bomData.filter(p => p.assembledQuantity > 0).forEach(part => {
                assembledData.push([
                    part.partNumber,
                    part.description,
                    part.assembledQuantity
                ]);
            });

            const wsAssembled = XLSX.utils.aoa_to_sheet(assembledData);
            XLSX.utils.book_append_sheet(wb, wsAssembled, 'Assembled Parts');

            // Pending parts sheet
            const pendingData = [
                ['Part Number', 'Description', 'Qty Required', 'Qty Assembled', 'Remaining']
            ];

            bomData.filter(p => p.status === 'Pending').forEach(part => {
                pendingData.push([
                    part.partNumber,
                    part.description,
                    part.quantity,
                    part.assembledQuantity,
                    part.quantity - part.assembledQuantity
                ]);
            });

            const wsPending = XLSX.utils.aoa_to_sheet(pendingData);
            XLSX.utils.book_append_sheet(wb, wsPending, 'Pending Parts');

            // Export the workbook
            XLSX.writeFile(wb, `BOM_Progress_Report_${new Date().toISOString().split('T')[0]}.xlsx`);
            
            showToast('Progress report exported to Excel successfully!', 'success');
        }

        // ─── New Feature: Consolidated Master Export ───
        function exportConsolidatedReport() {
            if (bomData.length === 0) {
                showToast('No data to export.', 'error');
                return;
            }

            const wb = XLSX.utils.book_new();
            const now = new Date();
            const dateStr = now.toLocaleDateString('en-GB');
            const timeStr = now.toLocaleTimeString('en-GB');

            const totalParts = bomData.length;
            const assembledParts = bomData.filter(p => p.status === 'Assembled').length;
            const totalQuantity = bomData.reduce((sum, p) => sum + p.quantity, 0);
            const assembledQuantity = bomData.reduce((sum, p) => sum + p.assembledQuantity, 0);
            const percentage = totalQuantity > 0 ? ((assembledQuantity / totalQuantity) * 100).toFixed(1) : 0;

            const workerMap = {};
            bomData.forEach(p => {
                const name = p.lastUpdatedBy || 'Unassigned';
                if (!workerMap[name]) workerMap[name] = { assembled: 0, pending: 0, total: 0 };
                workerMap[name].total += p.quantity;
                if (p.status === 'Assembled') workerMap[name].assembled += p.quantity;
                else workerMap[name].pending += p.quantity;
            });

            const summaryRows = [
                ['BOM Assembly Tracker - Consolidated Report'],
                ['Generated:', `${dateStr} ${timeStr}`],
                ['User:', getCurrentUserDisplayName()],
                [''],
                ['Overall Progress', `${percentage}%`],
                ['Total Parts', totalParts],
                ['Assembled Parts', assembledParts],
                ['Pending Parts', totalParts - assembledParts],
                ['Total Quantity', totalQuantity],
                ['Assembled Quantity', assembledQuantity],
                ['Pending Quantity', totalQuantity - assembledQuantity],
                [''],
                ['Worker Breakdown', 'Total Qty', 'Assembled Qty', 'Pending Qty', 'Progress %'],
            ];
            Object.keys(workerMap).forEach(name => {
                const w = workerMap[name];
                const pct = w.total > 0 ? ((w.assembled / w.total) * 100).toFixed(1) : '0.0';
                summaryRows.push([name, w.total, w.assembled, w.pending, `${pct}%`]);
            });

            const wsSummary = XLSX.utils.aoa_to_sheet(summaryRows);
            XLSX.utils.book_append_sheet(wb, wsSummary, 'Summary');

            const headers = ['Part Number', 'Description', 'Qty Required', 'Assembled Qty', 'Status', 'Assembled By', 'Last Updated', 'Sub Assembly', 'Full Assembly'];
            const partsRows = [headers];
            bomData.forEach(p => {
                partsRows.push([
                    p.partNumber,
                    p.description,
                    p.quantity,
                    p.assembledQuantity,
                    p.status,
                    p.lastUpdatedBy || '',
                    p.lastUpdatedAt ? new Date(p.lastUpdatedAt).toLocaleString() : '',
                    p.subAssembly || '',
                    p.fullAssembly || ''
                ]);
            });
            const wsParts = XLSX.utils.aoa_to_sheet(partsRows);
            XLSX.utils.book_append_sheet(wb, wsParts, 'All Parts');

            XLSX.writeFile(wb, `BOM_Consolidated_Report_${now.toISOString().split('T')[0]}.xlsx`);
            showToast('Consolidated report exported successfully!', 'success');
        }

        // ─── New Feature: Quick Share Summary ───
        function copyQuickSummary() {
            if (bomData.length === 0) {
                showToast('No data to share.', 'error');
                return;
            }

            const totalParts = bomData.length;
            const assembledParts = bomData.filter(p => p.status === 'Assembled').length;
            const pendingParts = totalParts - assembledParts;
            const totalQuantity = bomData.reduce((sum, p) => sum + p.quantity, 0);
            const assembledQuantity = bomData.reduce((sum, p) => sum + p.assembledQuantity, 0);
            const percentage = totalQuantity > 0 ? ((assembledQuantity / totalQuantity) * 100).toFixed(1) : '0.0';

            const workerMap = {};
            bomData.forEach(p => {
                const name = p.lastUpdatedBy || 'Unassigned';
                if (!workerMap[name]) workerMap[name] = 0;
                if (p.status === 'Assembled') workerMap[name]++;
            });
            const workerSummary = Object.keys(workerMap)
                .map(n => `${n}: ${workerMap[n]} parts`)
                .join(' | ');

            const fileInfo = currentFileHash ? `BOM: ${currentFileHash}` : 'Current BOM';

            const text = [
                `📦 ${fileInfo}`,
                `✅ ${assembledParts}/${totalParts} parts (${percentage}%)`,
                `📊 ${assembledQuantity}/${totalQuantity} units assembled`,
                `👥 ${workerSummary}`,
                `🕐 Updated: ${new Date().toLocaleString()}`
            ].join('\n');

            navigator.clipboard.writeText(text).then(() => {
                showToast('Summary copied to clipboard!', 'success');
            }).catch(() => {
                const textarea = document.createElement('textarea');
                textarea.value = text;
                document.body.appendChild(textarea);
                textarea.select();
                document.execCommand('copy');
                document.body.removeChild(textarea);
                showToast('Summary copied to clipboard!', 'success');
            });
        }

        // ─── New Feature: Export Progress Snapshot ───
        function exportProgressSnapshot() {
            if (bomData.length === 0) {
                showToast('No data to export.', 'error');
                return;
            }

            const snapshot = {
                version: 1,
                exportedBy: getCurrentUserDisplayName(),
                exportedAt: new Date().toISOString(),
                fileHash: currentFileHash,
                parts: bomData.map(p => ({
                    partNumber: p.partNumber,
                    subAssembly: p.subAssembly,
                    status: p.status,
                    assembledQuantity: p.assembledQuantity,
                    lastUpdatedBy: p.lastUpdatedBy,
                    lastUpdatedAt: p.lastUpdatedAt
                }))
            };

            const blob = new Blob([JSON.stringify(snapshot, null, 2)], { type: 'application/json' });
            const url = URL.createObjectURL(blob);
            const link = document.createElement('a');
            link.href = url;
            link.download = `BOM_Progress_${currentFileHash || 'snapshot'}_${new Date().toISOString().split('T')[0]}.bomprogress`;
            document.body.appendChild(link);
            link.click();
            document.body.removeChild(link);
            URL.revokeObjectURL(url);
            showToast('Progress snapshot exported!', 'success');
        }

        // ─── New Feature: Import Progress Snapshot ───
        function importProgressSnapshot(file) {
            const reader = new FileReader();
            reader.onload = function(e) {
                try {
                    const snapshot = JSON.parse(e.target.result);
                    if (!snapshot.parts || !Array.isArray(snapshot.parts)) {
                        showToast('Invalid progress file.', 'error');
                        return;
                    }

                    if (snapshot.fileHash && snapshot.fileHash !== currentFileHash) {
                        if (!confirm(`This progress file is for a different BOM (${snapshot.fileHash}).\nCurrent BOM: ${currentFileHash}\n\nImport anyway?`)) {
                            return;
                        }
                    }

                    let imported = 0;
                    snapshot.parts.forEach(sp => {
                        const match = bomData.find(p =>
                            p.partNumber === sp.partNumber &&
                            p.subAssembly === sp.subAssembly
                        );
                        if (match) {
                            if (sp.assembledQuantity > match.assembledQuantity) {
                                match.assembledQuantity = sp.assembledQuantity;
                                match.status = sp.status;
                                match.lastUpdatedBy = sp.lastUpdatedBy || snapshot.exportedBy;
                                match.lastUpdatedAt = sp.lastUpdatedAt || snapshot.exportedAt;
                                imported++;
                            }
                        }
                    });

                    saveToLocalStorage();
                    bomHierarchy = buildHierarchy(bomData);
                    renderHierarchicalTable();
                    showToast(`Imported progress for ${imported} parts from ${snapshot.exportedBy || 'Unknown'}!`, 'success');
                } catch (err) {
                    showToast('Failed to import progress file: ' + err.message, 'error');
                }
            };
            reader.readAsText(file);
        }

        // ─── Auth Integration ───
        function refreshUI() {
            document.querySelectorAll('.auth-required').forEach(el => el.style.display = isLoggedIn() ? '' : 'none');
            document.querySelectorAll('.auth-hidden').forEach(el => el.style.display = isLoggedIn() ? 'none' : '');
        }

        window.addEventListener('DOMContentLoaded', async function() {
            loadFromLocalStorage();
            await initAuth();
            setupAuthUI();
        });

    
