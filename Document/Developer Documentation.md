# BOM Assembly Tracker - Developer Documentation

## Document Information
- **Project**: BOM Assembly Tracker
- **Version**: 1.0.0
- **Last Updated**: December 8, 2025
- **Development Methodology**: Agile/Iterative Development
- **Technology Stack**: HTML5, CSS3, Vanilla JavaScript

---

## Table of Contents
1. [Project Overview](#1-project-overview)
2. [Architecture & Design Patterns](#2-architecture--design-patterns)
3. [Core Logic & Algorithms](#3-core-logic--algorithms)
4. [Data Structures](#4-data-structures)
5. [Module Breakdown](#5-module-breakdown)
6. [File Format Parsing](#6-file-format-parsing)
7. [State Management](#7-state-management)
8. [UI/UX Implementation](#8-uiux-implementation)
9. [Performance Optimizations](#9-performance-optimizations)
10. [Testing Strategy](#10-testing-strategy)
11. [Deployment](#11-deployment)
12. [Future Development](#12-future-development)

---

## 1. Project Overview

### 1.1 Development Approach
The project follows **Agile methodology** with iterative development cycles:
- **Sprint-based development**: Features delivered in incremental sprints
- **User-centric design**: Continuous feedback integration
- **Responsive design first**: Mobile-first approach for assembly floor usage
- **Progressive enhancement**: Core functionality works, enhanced features layer on top

### 1.2 Technology Choices

#### Why Vanilla JavaScript?
- **Zero dependencies**: No framework overhead, faster load times
- **Direct DOM manipulation**: Fine-grained control over performance
- **Lightweight**: ~2400 lines including all functionality
- **Offline-capable**: Works without internet after initial load
- **Browser compatibility**: Works across all modern browsers

#### Why Single-Page Application?
- **Portability**: Single HTML file, easy to deploy anywhere
- **Offline-first**: All logic embedded, no server required
- **Quick setup**: Drop file and run, no installation needed
- **Easy backup**: Single file backup contains everything

---

## 2. Architecture & Design Patterns

### 2.1 Architectural Pattern
**Client-Side MVC (Model-View-Controller) Variant**

```
┌─────────────────────────────────────────────────┐
│                    View Layer                    │
│  (DOM Elements, Event Listeners, UI Updates)    │
└─────────────────┬───────────────────────────────┘
                  │
                  ↓
┌─────────────────────────────────────────────────┐
│                Controller Layer                  │
│  (Event Handlers, Business Logic, Validation)   │
└─────────────────┬───────────────────────────────┘
                  │
                  ↓
┌─────────────────────────────────────────────────┐
│                  Model Layer                     │
│   (Data Structures, LocalStorage, State Mgmt)   │
└─────────────────────────────────────────────────┘
```

### 2.2 Key Design Patterns Used

#### 2.2.1 Module Pattern
Encapsulation of related functionality into logical modules:
- File parsing module (CSV, XLSX, PDF)
- Storage management module
- Rendering module
- Export module

#### 2.2.2 Observer Pattern
UI automatically updates when data changes:
```javascript
// When status changes, multiple UI elements update
function updateStatus(partId, newStatus) {
    // Update data model
    bomData[partId].status = newStatus;
    
    // Notify observers (UI components)
    updateProgressBar();
    updateStatistics();
    updateTableRow(partId);
    saveToLocalStorage();
}
```

#### 2.2.3 Strategy Pattern
Different parsing strategies for different file formats:
```javascript
function parseFile(file) {
    const extension = file.name.split('.').pop().toLowerCase();
    
    switch(extension) {
        case 'csv': return parseCSV(file);
        case 'xlsx': return parseXLSX(file);
        case 'pdf': return parsePDF(file);
    }
}
```

#### 2.2.4 Factory Pattern
Creating hierarchical data structures from flat data:
```javascript
function createHierarchicalStructure(flatData) {
    // Factory creates nested Assembly -> SubAssembly -> Part structure
    // Based on input data format
}
```

---

## 3. Core Logic & Algorithms

### 3.1 Hierarchical Data Structure Algorithm

#### Problem
Convert flat BOM list into 3-level hierarchy: Assembly → Sub-Assembly → Parts

#### Algorithm
```
INPUT: Flat array of parts with assembly/subassembly identifiers
OUTPUT: Nested object structure with 3 levels

1. Initialize empty assemblies map
2. FOR each part in input:
    a. Extract assembly name (or use "Main Assembly")
    b. Extract sub-assembly name (or use "General Parts")
    c. IF assembly doesn't exist:
        - Create new assembly object
        - Initialize sub-assemblies map
    d. IF sub-assembly doesn't exist in assembly:
        - Create new sub-assembly object
        - Initialize parts array
    e. ADD part to sub-assembly's parts array
3. RETURN assemblies map

Time Complexity: O(n) where n = number of parts
Space Complexity: O(n)
```

#### Implementation Highlights
```javascript
function organizeHierarchy(parts) {
    const assemblies = {};
    
    parts.forEach(part => {
        const assemblyName = part.assembly || 'Main Assembly';
        const subAssemblyName = part.subAssembly || 'General Parts';
        
        if (!assemblies[assemblyName]) {
            assemblies[assemblyName] = {
                name: assemblyName,
                subAssemblies: {}
            };
        }
        
        if (!assemblies[assemblyName].subAssemblies[subAssemblyName]) {
            assemblies[assemblyName].subAssemblies[subAssemblyName] = {
                name: subAssemblyName,
                parts: []
            };
        }
        
        assemblies[assemblyName].subAssemblies[subAssemblyName].parts.push(part);
    });
    
    return assemblies;
}
```

### 3.2 Progress Calculation Algorithm

#### Logic
Calculate real-time assembly progress considering partial quantities

```
For each part:
    assembled_qty = current assembled quantity
    required_qty = total required quantity
    part_progress = (assembled_qty / required_qty) * 100

Overall Progress = Σ(part_progress) / total_parts
```

#### Implementation
```javascript
function calculateProgress() {
    let totalParts = 0;
    let assembledParts = 0;
    let pendingParts = 0;
    
    Object.values(bomData).forEach(file => {
        file.parts.forEach(part => {
            const qty = parseInt(part.quantity) || 1;
            const assembled = parseInt(part.assembled) || 0;
            
            totalParts += qty;
            assembledParts += assembled;
            pendingParts += (qty - assembled);
        });
    });
    
    const progressPercentage = totalParts > 0 
        ? Math.round((assembledParts / totalParts) * 100) 
        : 0;
    
    return { totalParts, assembledParts, pendingParts, progressPercentage };
}
```

### 3.3 Search Algorithm

#### Approach: Multi-field Fuzzy Search
```
INPUT: Search query string
OUTPUT: Filtered parts matching query

1. Convert query to lowercase
2. FOR each part:
    a. Create searchable string: partNo + description + assembly + subAssembly
    b. Convert to lowercase
    c. IF searchable string contains query:
        - ADD part to results
3. RETURN filtered results

Time Complexity: O(n*m) where n=parts, m=average string length
Optimization: Case-insensitive, includes partial matches
```

### 3.4 File Hash Generation

#### Purpose
Uniquely identify uploaded files to prevent duplicates and enable multi-file management

#### Algorithm
```javascript
function generateFileHash(file) {
    // Combine file properties for unique identifier
    return `${file.name}_${file.size}_${file.lastModified}`;
}
```

**Why this approach?**
- Fast computation (no need to read entire file)
- Unique enough for practical use cases
- Same file uploaded twice = same hash (prevents duplicates)
- Different files = different hash (allows multiple BOMs)

---

## 4. Data Structures

### 4.1 Primary Data Structure

```javascript
// Global BOM data structure
const bomData = {
    "fileHash123": {
        fileName: "Machine_A_BOM.xlsx",
        uploadDate: "2025-12-08T10:30:00",
        parts: [
            {
                id: "unique_part_id",
                partNumber: "P-12345",
                description: "Motor Assembly",
                quantity: 6,
                assembled: 4,          // Assembled count
                pending: 2,            // Pending count
                status: "partial",     // 'assembled', 'pending', 'partial'
                assembly: "Engine Unit",
                subAssembly: "Drive System"
            }
            // ... more parts
        ]
    }
    // ... more files
};
```

### 4.2 Data Structure Benefits

| Feature | Benefit |
|---------|---------|
| **File-level grouping** | Multiple BOMs can coexist |
| **Hash-based keys** | Fast lookup and deduplication |
| **Flat parts array** | Easy iteration and filtering |
| **Status tracking** | Real-time progress monitoring |
| **Quantity fields** | Partial assembly support |

### 4.3 LocalStorage Schema

```javascript
// Storage key: 'bomTrackerData'
{
    version: "1.0",
    lastModified: "2025-12-08T15:45:00",
    files: {
        // Same structure as bomData
    }
}
```

---

## 5. Module Breakdown

### 5.1 File Upload Module

**Responsibilities:**
- Handle file input events
- Validate file types
- Trigger appropriate parser
- Generate unique file identifiers
- Update UI with loaded data

**Key Functions:**
- `handleFileUpload(event)`
- `generateFileHash(file)`
- `validateFileType(file)`

### 5.2 Parsing Module

#### 5.2.1 CSV Parser
```javascript
function parseCSV(file) {
    // Read file as text
    // Split by newlines
    // Parse headers from first row
    // Map each row to object using headers
    // Return structured data
}
```

**Challenges Solved:**
- Different delimiters (comma, semicolon, tab)
- Quoted fields with commas
- Empty cells handling
- Header normalization

#### 5.2.2 XLSX Parser
```javascript
function parseXLSX(file) {
    // Use FileReader to read as ArrayBuffer
    // Parse with XLSX library (embedded)
    // Extract first sheet
    // Convert to JSON format
    // Return structured data
}
```

**Library Used:** SheetJS (XLSX.js)  
**Why:** Industry standard, comprehensive format support

#### 5.2.3 PDF Parser
```javascript
function parsePDF(file) {
    // Use FileReader to read as ArrayBuffer
    // Parse with PDF.js library
    // Extract text from all pages
    // Apply regex patterns to identify part data
    // Structure into part objects
    // Return structured data
}
```

**Library Used:** PDF.js (Mozilla)  
**Why:** Robust, well-maintained, client-side parsing

**Challenge:** PDF text extraction varies by format
**Solution:** Multiple regex patterns to handle different layouts

### 5.3 Rendering Module

**Responsibilities:**
- Generate hierarchical HTML structure
- Apply conditional styling
- Attach event listeners
- Handle expand/collapse interactions

**Key Functions:**
- `renderHierarchicalTable()`
- `createAssemblyRow(assembly)`
- `createSubAssemblyRow(subAssembly)`
- `createPartRow(part)`

**Performance Consideration:**
- DocumentFragment for batch DOM insertion
- Event delegation for status toggle buttons
- Conditional rendering (only render visible sections)

### 5.4 State Management Module

**Responsibilities:**
- Maintain application state
- Persist to LocalStorage
- Load saved state on startup
- Handle state updates

**Key Functions:**
- `saveToLocalStorage()`
- `loadFromLocalStorage()`
- `updatePartStatus(partId, status)`
- `resetAllStatus()`

### 5.5 Export Module

**Responsibilities:**
- Generate Excel files with multiple sheets
- Apply conditional formatting (colors)
- Include hierarchical structure
- Handle different export modes

**Key Functions:**
- `exportBOM(mode)` // 'all', 'assembled', 'pending'
- `exportChanges()`
- `generateExcelSheet(data, colorMode)`

**Library Used:** XLSX.js (same as parsing)  
**Why:** Consistent bidirectional support (read and write)

### 5.6 Search & Filter Module

**Responsibilities:**
- Real-time search across all fields
- Filter by status (all/assembled/pending)
- Update UI with filtered results

**Key Functions:**
- `searchParts(query)`
- `applyFilter(status)`
- `combineSearchAndFilter()`

**Optimization:** Debouncing search input (300ms delay)

---

## 6. File Format Parsing

### 6.1 Column Name Mapping

**Challenge:** Different BOM files use different column names

**Solution:** Flexible header mapping

```javascript
const headerMappings = {
    partNumber: ['part number', 'part no', 'pn', 'item number', 'part_no'],
    description: ['description', 'part description', 'item description', 'desc'],
    quantity: ['quantity', 'qty', 'required qty', 'req qty', 'count'],
    assembly: ['assembly', 'main assembly', 'assy', 'group'],
    subAssembly: ['sub assembly', 'sub-assembly', 'subassembly', 'sub group']
};

function findMatchingHeader(headers, possibleNames) {
    // Case-insensitive search through possible names
    // Return first match found
}
```

### 6.2 Data Validation

```javascript
function validatePartData(part) {
    // Check required fields exist
    if (!part.partNumber || !part.description) {
        return false;
    }
    
    // Validate quantity is positive number
    part.quantity = Math.max(1, parseInt(part.quantity) || 1);
    
    // Initialize status fields
    part.assembled = 0;
    part.pending = part.quantity;
    part.status = 'pending';
    
    return true;
}
```

---

## 7. State Management

### 7.1 Application State Flow

```
User Action → Event Handler → Update State → Save to Storage → Update UI
     ↓                                                              ↑
     └──────────────────────────────────────────────────────────────┘
                        (UI reflects state)
```

### 7.2 LocalStorage Strategy

**Why LocalStorage?**
- Persistent across sessions
- No server required
- Synchronous API (simpler code)
- Sufficient capacity (5-10MB)

**Storage Operations:**
```javascript
// Save
function saveToLocalStorage() {
    const dataToSave = {
        version: '1.0',
        lastModified: new Date().toISOString(),
        files: bomData
    };
    localStorage.setItem('bomTrackerData', JSON.stringify(dataToSave));
}

// Load
function loadFromLocalStorage() {
    const saved = localStorage.getItem('bomTrackerData');
    if (saved) {
        const data = JSON.parse(saved);
        bomData = data.files;
        renderAllFiles();
    }
}
```

**Error Handling:**
- Try-catch blocks for quota exceeded errors
- Graceful degradation if storage unavailable
- User notification on storage errors

---

## 8. UI/UX Implementation

### 8.1 Responsive Design Strategy

**Approach: Mobile-First Design**

```css
/* Base styles (mobile) */
.controls button {
    width: calc(100% - 30px);
    padding: 10px 20px;
}

/* Tablet and up */
@media (min-width: 768px) {
    .controls button {
        width: auto;
        min-width: 200px;
    }
}
```

**Breakpoints:**
- **Mobile**: < 768px (full-width buttons, stacked layout)
- **Tablet**: 768px - 1024px (flexible layout)
- **Desktop**: > 1024px (optimized spacing)

### 8.2 Progressive Enhancement

**Level 1: Core Functionality**
- File upload works
- Basic table display
- Status toggle functional

**Level 2: Enhanced Features**
- Search and filter
- Progress bar animations
- Export functionality

**Level 3: Polish**
- Smooth transitions
- Color coding
- Hover effects
- Responsive design

### 8.3 Accessibility Considerations

- **Color + Icons**: Status indicated by both color AND icon (✓, ⏳)
- **Button sizing**: Minimum 44x44px touch targets (mobile)
- **Keyboard navigation**: All functions accessible via keyboard
- **Focus indicators**: Visible focus states on interactive elements

---

## 9. Performance Optimizations

### 9.1 Rendering Optimizations

#### DocumentFragment Usage
```javascript
function renderLargeTable(parts) {
    const fragment = document.createDocumentFragment();
    
    parts.forEach(part => {
        const row = createPartRow(part);
        fragment.appendChild(row);
    });
    
    // Single DOM insertion (fast)
    tableBody.appendChild(fragment);
}
```

**Benefit:** Batch DOM operations reduce reflows/repaints

#### Event Delegation
```javascript
// Instead of adding listener to each button
tableBody.addEventListener('click', (e) => {
    if (e.target.classList.contains('status-toggle')) {
        handleStatusToggle(e.target);
    }
});
```

**Benefit:** Fewer event listeners = less memory, faster rendering

### 9.2 Search Debouncing

```javascript
let searchTimeout;
function handleSearchInput(query) {
    clearTimeout(searchTimeout);
    searchTimeout = setTimeout(() => {
        performSearch(query);
    }, 300); // Wait 300ms after user stops typing
}
```

**Benefit:** Reduces unnecessary search operations

### 9.3 Lazy Loading Considerations

**Future Enhancement:** For very large BOMs (10,000+ parts)
- Virtual scrolling: Only render visible rows
- Pagination: Load chunks of data
- Web Workers: Parse large files in background

---

## 10. Testing Strategy

### 10.1 Manual Testing Checklist

#### File Upload Testing
- [ ] CSV file upload and parsing
- [ ] XLSX file upload and parsing
- [ ] PDF file upload and parsing
- [ ] Multiple file uploads
- [ ] Duplicate file handling
- [ ] Invalid file type rejection
- [ ] Large file handling (> 5MB)

#### Functionality Testing
- [ ] Part status toggle (pending → assembled)
- [ ] Progress calculation accuracy
- [ ] Search functionality (all fields)
- [ ] Filter functionality (all/assembled/pending)
- [ ] Export All generates correct Excel
- [ ] Export Assembled includes only assembled parts
- [ ] Export Pending includes only pending parts
- [ ] Reset All Status works correctly
- [ ] Clear Storage removes all data

#### UI/UX Testing
- [ ] Mobile responsive (< 768px)
- [ ] Tablet responsive (768px - 1024px)
- [ ] Desktop layout (> 1024px)
- [ ] Touch targets adequate (mobile)
- [ ] Buttons properly aligned
- [ ] Progress bar updates smoothly
- [ ] Color coding visible

#### Data Persistence Testing
- [ ] Data persists after browser refresh
- [ ] Data persists after browser close/reopen
- [ ] Clear storage actually removes data
- [ ] Multiple BOMs maintained separately

### 10.2 Browser Compatibility Testing

| Browser | Version | Status |
|---------|---------|--------|
| Chrome | Latest | ✓ Tested |
| Edge | Latest | ✓ Tested |
| Firefox | Latest | ✓ Tested |
| Safari | Latest | ✓ Tested |

### 10.3 Error Scenarios Testing

- [ ] LocalStorage quota exceeded
- [ ] Corrupted file upload
- [ ] Missing required columns in BOM
- [ ] Invalid data types in cells
- [ ] Network offline (should still work)

---

## 11. Deployment

### 11.1 Deployment Steps

**Single-File Deployment:**
1. No build process required (vanilla JS)
2. Copy `BOM Tracker Tool.html` to deployment location
3. Access via any web server or file:// protocol
4. Works immediately, no configuration needed

### 11.2 Hosting Options

#### Option 1: File System
- Copy file to local drive or network share
- Users open directly in browser
- **Pros**: Zero cost, simple
- **Cons**: File path-dependent

#### Option 2: Web Server
- Host on internal company server
- Access via URL (http://intranet/bom-tracker)
- **Pros**: Centralized, easy access
- **Cons**: Requires server

#### Option 3: Cloud Hosting
- Upload to cloud storage (GitHub Pages, Netlify, etc.)
- **Pros**: Accessible anywhere
- **Cons**: Data privacy (localStorage is local, so safe)

### 11.3 Version Management

**Versioning Strategy:**
- Embed version in HTML comment: `<!-- Version 1.0.0 -->`
- Version history in file name: `BOM_Tracker_v1.0.0.html`
- Track changes in separate changelog.md

---

## 12. Future Development

### 12.1 Planned Enhancements

#### Phase 2 Features
1. **Barcode/QR Code Integration**
   - Use device camera to scan part numbers
   - Auto-lookup and mark assembled
   
2. **Photo Attachments**
   - Take photo of assembled component
   - Store with part record
   - Include in export reports

3. **Time Tracking**
   - Record time spent per part/assembly
   - Generate productivity reports
   - Identify bottlenecks

4. **Multi-User Collaboration**
   - Cloud sync via Firebase/Supabase
   - Real-time updates across devices
   - User authentication and roles

5. **Analytics Dashboard**
   - Charts and graphs for progress
   - Historical data analysis
   - Performance metrics

#### Phase 3 Features
1. **ERP Integration**
   - Connect to inventory management system
   - Auto-update stock levels
   - Generate purchase orders

2. **Mobile Native App**
   - iOS and Android apps
   - Better camera integration
   - Push notifications

3. **Voice Commands**
   - Hands-free operation
   - "Mark part P-12345 as assembled"

### 12.2 Technical Debt & Refactoring

**Current Items:**
- [ ] Separate CSS into external file (for easier maintenance)
- [ ] Modularize JavaScript (ES6 modules)
- [ ] Add TypeScript for type safety
- [ ] Implement unit tests (Jest/Mocha)
- [ ] Add integration tests
- [ ] Document all functions with JSDoc
- [ ] Optimize for very large BOMs (10,000+ parts)

### 12.3 Code Quality Improvements

**Standards to Implement:**
- ESLint configuration for code consistency
- Prettier for formatting
- Git hooks for pre-commit checks
- Continuous Integration (CI) pipeline
- Automated testing in CI

---

## 13. Development Best Practices Applied

### 13.1 Agile Principles

✓ **Iterative Development**: Features built incrementally  
✓ **User Feedback**: Requirements refined based on user needs  
✓ **Working Software**: Functional tool at each stage  
✓ **Continuous Improvement**: Regular enhancements  
✓ **Simplicity**: Build what's needed, when needed  

### 13.2 Clean Code Principles

✓ **Meaningful Names**: Functions and variables clearly named  
✓ **Single Responsibility**: Each function has one clear purpose  
✓ **DRY (Don't Repeat Yourself)**: Reusable functions  
✓ **Comments**: Complex logic documented  
✓ **Error Handling**: Graceful failure handling  

### 13.3 SOLID Principles

✓ **Single Responsibility**: Modules focused on specific tasks  
✓ **Open/Closed**: Extensible without modifying core  
✓ **Interface Segregation**: Small, focused function interfaces  
✓ **Dependency Inversion**: High-level logic doesn't depend on details  

---

## 14. Troubleshooting Guide

### Common Issues

#### Issue: Data not persisting
**Cause**: LocalStorage disabled or quota exceeded  
**Solution**: Check browser settings, clear storage

#### Issue: File not parsing correctly
**Cause**: Unexpected column names or formats  
**Solution**: Update header mappings, add format validation

#### Issue: Slow performance with large BOMs
**Cause**: Too many DOM elements  
**Solution**: Implement virtual scrolling or pagination

#### Issue: Export not working
**Cause**: XLSX library not loaded  
**Solution**: Verify library is embedded in HTML

---

## 15. Conclusion

The BOM Assembly Tracker demonstrates modern web development best practices:

- **Agile methodology** for iterative, user-focused development
- **Clean architecture** with clear separation of concerns
- **Performance optimization** for smooth user experience
- **Responsive design** for cross-device compatibility
- **Offline-first** approach for reliability
- **Zero-dependency** for simplicity and portability

The codebase is maintainable, extensible, and production-ready while remaining accessible to developers of all skill levels.

---

## 16. Contact & Support

**Development Team**: BOM Tracker Development Team  
**Documentation Version**: 1.0.0  
**Last Updated**: December 8, 2025

For technical questions or contributions, refer to the project repository or contact the development team.

---

**End of Developer Documentation**
