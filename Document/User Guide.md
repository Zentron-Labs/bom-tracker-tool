# BOM Assembly Tracker - User Guide

## 📖 Welcome to BOM Assembly Tracker!

This guide will help you understand how to use the BOM Assembly Tracker tool effectively for tracking machine assembly progress and managing stock records.

---

## Table of Contents

1. [Getting Started](#1-getting-started)
2. [Understanding the Interface](#2-understanding-the-interface)
3. [Uploading BOM Files](#3-uploading-bom-files)
4. [Tracking Assembly Progress](#4-tracking-assembly-progress)
5. [Searching and Filtering](#5-searching-and-filtering)
6. [Exporting Reports](#6-exporting-reports)
7. [Managing Data](#7-managing-data)
8. [Tips and Best Practices](#8-tips-and-best-practices)
9. [Troubleshooting](#9-troubleshooting)
10. [FAQs](#10-faqs)

---

## 1. Getting Started

### 1.1 Accessing the Tool

**On Desktop:**
1. Open the file `BOM Tracker Tool.html` in your web browser
2. Or access via company intranet URL (if hosted on server)

**On Mobile/Tablet:**
1. Navigate to the tool using your mobile browser
2. Add to home screen for quick access
3. Works offline once loaded

### 1.2 First-Time Setup

✅ **No installation required!**  
✅ **No login needed!**  
✅ **Works immediately!**

The tool starts with a clean slate. Your first step is to upload a BOM file.

---

## 2. Understanding the Interface

### 2.1 Main Screen Layout

```
┌─────────────────────────────────────────────┐
│        ⚙️ BOM Assembly Tracker             │
├─────────────────────────────────────────────┤
│  📁 Upload BOM File (CSV, XLSX, PDF)       │ ← Upload button
│  📊 Export All                              │
│  ✓ Export Assembled                         │
│  ⏳ Export Pending                           │
│  📋 Export Changes (Excel)                  │
│  [All Parts ▼]                              │ ← Filter dropdown
│  🔄 Reset All                               │
│  🗑️ Clear Storage                           │
├─────────────────────────────────────────────┤
│  Assembly Progress: 45% Complete            │ ← Progress section
│  Total: 100 | Assembled: 45 | Pending: 55  │
│  [████████░░░░░░░░░░] 45%                   │
├─────────────────────────────────────────────┤
│  🔍 Search parts...              [Clear]    │ ← Search box
├─────────────────────────────────────────────┤
│  Part No | Description | Qty | Status       │ ← Parts table
│  ───────────────────────────────────────    │
│  P-001   | Motor       | 2   | ✓ Assembled  │
│  P-002   | Bolt        | 10  | ⏳ Pending    │
│  ...                                        │
└─────────────────────────────────────────────┘
```

### 2.2 Button Guide

| Button | Icon | Purpose |
|--------|------|---------|
| **Upload BOM File** | 📁 | Upload CSV, XLSX, or PDF BOM files |
| **Export All** | 📊 | Download complete BOM with all statuses |
| **Export Assembled** | ✓ | Download only assembled parts (GREEN) |
| **Export Pending** | ⏳ | Download only pending parts (YELLOW) |
| **Export Changes** | 📋 | Download changes made during assembly |
| **Reset All** | 🔄 | Clear all assembly statuses (start fresh) |
| **Clear Storage** | 🗑️ | Delete all saved data from device |

### 2.3 Understanding Status Indicators

| Status | Icon | Color | Meaning |
|--------|------|-------|---------|
| **Assembled** | ✓ | Green | Part has been assembled and verified |
| **Pending** | ⏳ | Yellow | Part is waiting to be assembled |
| **Partial** | ⏳ | Yellow | Some quantities assembled, some pending |

---

## 3. Uploading BOM Files

### 3.1 Supported File Formats

✅ **CSV** (.csv) - Comma-separated values  
✅ **Excel** (.xlsx, .xls) - Microsoft Excel files  
✅ **PDF** (.pdf) - PDF documents with part tables  

### 3.2 Step-by-Step: Upload Your First BOM

**Step 1:** Click the blue "📁 Upload BOM File" button

**Step 2:** Select your BOM file from computer/device

**Step 3:** Wait for file to process (usually 1-2 seconds)

**Step 4:** Your parts will appear in the table below

**Step 5:** Progress bar will show 0% (nothing assembled yet)

### 3.3 What Your BOM File Should Contain

Your BOM file should have these columns (any of these names work):

| Required | Column Names (any of these) |
|----------|------------------------------|
| ✅ **Part Number** | Part Number, Part No, PN, Item Number |
| ✅ **Description** | Description, Part Description, Item Description |
| ✅ **Quantity** | Quantity, Qty, Required Qty, Count |
| Optional | Assembly, Main Assembly, Group |
| Optional | Sub-Assembly, Sub Group |

**Example BOM File:**
```
Part Number, Description, Quantity, Assembly, Sub-Assembly
P-001, Electric Motor, 2, Engine Unit, Drive System
P-002, Mounting Bolt M10, 12, Engine Unit, Drive System
P-003, Control Panel, 1, Electronics, Control System
```

### 3.4 Multiple File Uploads

✅ **You can upload multiple BOM files!**

Each file is tracked separately:
- Machine A BOM → tracked independently
- Machine B BOM → tracked independently
- All progress is maintained per file

**To add another BOM:**
1. Simply click "Upload BOM File" again
2. Select a different BOM file
3. Both BOMs will show in the table

---

## 4. Tracking Assembly Progress

### 4.1 Daily Workflow for Assembly Team

#### Morning Setup
1. **Open the tool** on your device (phone/tablet/computer)
2. **Upload today's BOM** (if not already uploaded)
3. **Check which parts** need to be assembled

#### During Assembly
1. **Open your design app** to view machine design
2. **Tap on component** in design app to see part number
3. **Find the same part number** in BOM Tracker (use search if needed)
4. **Physically assemble** the component
5. **Mark as assembled** in BOM Tracker:
   - Click the "⏳ Pending" button next to the part
   - It changes to "✓ Assembled" (turns green)
6. **Watch progress bar** update automatically
7. **Repeat** for each component

#### End of Day
1. **Review progress** - Check completion percentage
2. **Export reports** (see Section 6)
3. **Share with stock team** via email/messaging

### 4.2 Marking Parts as Assembled

#### Method 1: Single Part
Click the status button next to any part:
- Click "⏳ Pending" → Changes to "✓ Assembled"
- Click "✓ Assembled" → Changes back to "⏳ Pending"

#### Method 2: Partial Quantities
If a part has quantity 10 and you assembled 6:
1. Click status button 6 times (each click adds 1 assembled)
2. Status shows: "6/10 Assembled, 4 Pending"
3. Keep clicking until all 10 are assembled

### 4.3 Understanding Progress Updates

**Progress Bar:**
- Updates instantly when you mark parts
- Shows percentage complete (0% to 100%)
- Green fill indicates completed portion

**Statistics Box:**
- **Total Parts**: Total quantity of all parts needed
- **Assembled**: How many you've completed
- **Pending**: How many are left

**Example:**
```
Total: 156 parts
Assembled: 98 parts (62.8%)
Pending: 58 parts (37.2%)
```

### 4.4 Hierarchical View

Parts are organized in 3 levels:

**Level 1: Assembly** (e.g., "Engine Unit")  
├─ **Level 2: Sub-Assembly** (e.g., "Drive System")  
│  └─ **Level 3: Parts** (e.g., "P-001: Motor")

**Expanding/Collapsing:**
- Click ▶ icon to expand and see sub-assemblies
- Click ▼ icon to collapse
- Helps organize large BOMs with hundreds of parts

---

## 5. Searching and Filtering

### 5.1 Search Functionality

**Search Box Location:** Below the progress bar

**What you can search:**
- Part numbers (e.g., "P-001")
- Part descriptions (e.g., "motor")
- Assembly names (e.g., "engine")
- Sub-assembly names (e.g., "drive")

**How to search:**
1. Click in the search box
2. Type your search term
3. Results appear instantly (no need to press Enter)
4. Search works across all fields

**Clear Search:**
- Click the "Clear" button to reset search
- Or delete text from search box

**Search Tips:**
- Partial matches work: "mot" finds "motor"
- Case doesn't matter: "MOTOR" = "motor"
- Search multiple files at once

### 5.2 Filter Options

**Filter Dropdown:** Located in button area

**Filter Options:**
1. **All Parts** - Show everything
2. **Assembled Only** - Show only completed parts (✓)
3. **Pending Only** - Show only incomplete parts (⏳)

**When to use:**
- **Assembled Only**: Review what you've completed
- **Pending Only**: See what's left to do
- Helps focus on specific tasks

### 5.3 Combining Search + Filter

**You can use both at the same time!**

**Example:**
- Filter: "Pending Only"
- Search: "bolt"
- Result: Shows only pending bolts

This helps you find exactly what you need quickly.

---

## 6. Exporting Reports

### 6.1 Understanding Export Options

| Export Type | Color | Contains | Use Case |
|-------------|-------|----------|----------|
| **Export All** | White | All parts (assembled + pending) | Complete records, management review |
| **Export Assembled** | 🟢 Green | Only assembled parts | Daily completion report |
| **Export Pending** | 🟡 Yellow | Only pending/incomplete parts | Stock shortage report |
| **Export Changes** | White | Parts with status changes | Audit trail |

### 6.2 Export All

**Purpose:** Complete BOM with current status

**When to use:**
- End of shift report
- Management review
- Complete documentation

**How to export:**
1. Click "📊 Export All" button
2. Excel file downloads automatically
3. File name: `BOM_Complete_[date].xlsx`

**File contents:**
- All parts listed
- Assembly hierarchy maintained
- Status shown (Assembled/Pending)
- Quantities displayed

### 6.3 Export Assembled (Green Report)

**Purpose:** Show what has been completed

**When to use:**
- Share progress with team
- Record completed work
- Success reporting

**How to export:**
1. Click "✓ Export Assembled" button
2. Excel file downloads with GREEN background
3. File name: `BOM_Assembled_[date].xlsx`

**File contents:**
- Only assembled parts
- Shows completed quantities
- Green color coding for easy identification

### 6.4 Export Pending (Yellow Report)

**Purpose:** Identify parts that need attention

**When to use:**
- ⭐ **Most important for stock team!**
- Shows which parts are insufficient
- Indicates what needs to be borrowed/ordered

**How to export:**
1. Click "⏳ Export Pending" button
2. Excel file downloads with YELLOW background
3. File name: `BOM_Pending_[date].xlsx`

**File contents:**
- Only pending/incomplete parts
- Shows shortage quantities
- Yellow color coding = **STOCK SHORTAGE ALERT**

**For Stock Team:**
- Yellow parts = Need immediate attention
- Check quantities to see how many needed
- Arrange borrowing/procurement accordingly

### 6.5 Sharing Reports

**Via Email:**
1. Export the needed report
2. Attach file to email
3. Send to stock recorder or manager

**Via Messaging (WhatsApp, etc.):**
1. Export the report
2. Share file through messaging app

**Via Network Share:**
1. Export the report
2. Copy to shared network folder

---

## 7. Managing Data

### 7.1 Data Persistence

**Automatic Saving:**
✅ Every status change is saved automatically  
✅ Data persists when you close browser  
✅ Data remains after computer restart  
✅ No "Save" button needed  

**How it works:**
- Data is stored on your device (browser storage)
- Not sent to any server (private)
- Stays until you clear it

### 7.2 Reset All Status

**Purpose:** Clear all assembly progress, start fresh

**When to use:**
- Starting a new day/shift
- Re-assembling same machine
- Testing the system

**How to reset:**
1. Click "🔄 Reset All" button
2. Confirm the action (warning prompt)
3. All parts return to "Pending" status
4. Progress resets to 0%
5. **BOM file data is kept** (not deleted)

**Note:** You can re-upload the same BOM or continue with existing data.

### 7.3 Clear Storage

**Purpose:** Delete ALL data from device

**When to use:**
- Finished with all projects
- Switching to different machines
- Clearing old data

**How to clear:**
1. Click "🗑️ Clear Storage" button
2. Confirm deletion (warning prompt)
3. **ALL data is permanently deleted**
4. You'll need to re-upload BOM files

**⚠️ Warning:** This cannot be undone! Export any important data first.

### 7.4 Backup Your Data

**Best Practice:** Export reports regularly

**Backup Strategy:**
1. Export All at end of each day
2. Save exported files to computer/cloud
3. These Excel files serve as backup
4. Can reference them later if needed

---

## 8. Tips and Best Practices

### 8.1 For Assembly Personnel

✅ **Upload BOM first thing in the morning**  
✅ **Keep tool open on tablet/phone during assembly**  
✅ **Mark parts immediately after assembling** (don't wait)  
✅ **Use search to find parts quickly**  
✅ **Check progress periodically** to stay on track  
✅ **Export at end of shift** (even if not 100% complete)  

### 8.2 For Stock Recorders

✅ **Request "Export Pending" daily** from assembly team  
✅ **Yellow parts = Priority items** for procurement  
✅ **Check quantities** to know exact shortage  
✅ **Export Assembled shows consumption** for inventory update  
✅ **Keep exported files** for historical records  
✅ **Plan next day's stock** based on pending parts  

### 8.3 Mobile Device Tips

✅ **Add to home screen** for quick access  
✅ **Works offline** after first load  
✅ **Use landscape mode** for better table view  
✅ **Buttons are touch-friendly** (large enough)  
✅ **Zoom in if needed** - responsive design adapts  

### 8.4 Efficiency Tips

💡 **Use Search:** Don't scroll, search for part number  
💡 **Filter Pending:** Focus on what's left to do  
💡 **Group Similar Parts:** Assemble similar items together  
💡 **Mark As You Go:** Update immediately, not in batch  
💡 **Check Progress:** Motivates to complete remaining parts  

---

## 9. Troubleshooting

### 9.1 Common Issues and Solutions

#### Problem: File won't upload
**Solutions:**
- Check file format (CSV, XLSX, or PDF only)
- File might be corrupted - try re-saving
- File might be too large (keep under 10MB)
- Try a different browser

#### Problem: Parts not showing after upload
**Solutions:**
- Check if file has correct column names
- Verify file isn't empty
- Refresh browser and try again
- Check browser console for errors (F12)

#### Problem: Status button not working
**Solutions:**
- Click directly on the button (not nearby)
- Refresh browser
- Clear browser cache
- Try different browser

#### Problem: Data disappeared after closing browser
**Solutions:**
- Check if browser is in private/incognito mode (doesn't save)
- Browser storage might be disabled
- Use normal browsing mode
- Export data regularly as backup

#### Problem: Can't export Excel files
**Solutions:**
- Check browser allows downloads
- Disable popup blockers
- Try different browser
- Check device storage space

#### Problem: Search not working
**Solutions:**
- Clear search box and try again
- Type slowly (results appear as you type)
- Check spelling
- Try partial words

### 9.2 Browser Compatibility

**Recommended Browsers:**
- ✅ Google Chrome (Latest)
- ✅ Microsoft Edge (Latest)
- ✅ Mozilla Firefox (Latest)
- ✅ Safari (Latest)

**Not Recommended:**
- ❌ Internet Explorer (outdated)
- ❌ Very old browser versions

### 9.3 Performance Issues

**If tool is slow:**
- Close other browser tabs
- Restart browser
- Clear browser cache
- Check if BOM has too many parts (>10,000)
- Try on different device

---

## 10. FAQs

### General Questions

**Q: Do I need internet connection?**  
A: No! After first load, works completely offline.

**Q: Is my data stored on a server?**  
A: No, all data stays on your device only (private).

**Q: Can multiple people use this at once?**  
A: Yes, but each person has their own data (not synced).

**Q: How much data can I store?**  
A: Depends on browser, usually 5-10 MB (thousands of parts).

**Q: Does this work on phones?**  
A: Yes! Fully responsive for mobile devices.

### File Upload Questions

**Q: What if my BOM has different column names?**  
A: Tool recognizes many variations automatically.

**Q: Can I upload multiple files?**  
A: Yes! Each file is tracked separately.

**Q: What if I upload the same file twice?**  
A: Tool detects duplicates and won't add again.

**Q: Do I need to format my BOM specially?**  
A: No, most standard BOM formats work as-is.

### Assembly Tracking Questions

**Q: Can I undo marking a part as assembled?**  
A: Yes, click the status button again to toggle.

**Q: What if I partially assemble something?**  
A: Click multiple times to track partial quantities.

**Q: Can I see history of changes?**  
A: Export Changes shows what was modified.

**Q: What if I make a mistake?**  
A: Just click status button to correct it.

### Export Questions

**Q: What format are exports in?**  
A: Microsoft Excel (.xlsx) format.

**Q: Why are some exports colored?**  
A: Green = Assembled (success), Yellow = Pending (needs attention).

**Q: Can I edit exported Excel files?**  
A: Yes! Standard Excel files, fully editable.

**Q: Do exports include all columns?**  
A: Yes, complete information with hierarchy.

### Data Management Questions

**Q: How often should I export?**  
A: Daily at minimum, or whenever completing work.

**Q: When should I use Reset All?**  
A: When starting fresh assembly of same or new machine.

**Q: When should I use Clear Storage?**  
A: When completely done with all projects and want to start clean.

**Q: Can I recover deleted data?**  
A: No, so always export before clearing!

---

## 11. Quick Reference Card

### 📋 Daily Checklist

**Morning:**
- [ ] Open BOM Tracker
- [ ] Upload today's BOM (if new)
- [ ] Check how many parts to assemble

**During Work:**
- [ ] Look at design app for part number
- [ ] Find part in BOM Tracker (search if needed)
- [ ] Assemble the physical part
- [ ] Mark as assembled in tracker
- [ ] Check progress bar

**End of Day:**
- [ ] Review completion percentage
- [ ] Export All (for records)
- [ ] Export Pending (for stock team)
- [ ] Share reports with stock recorder

### ⌨️ Keyboard Shortcuts

| Action | Shortcut |
|--------|----------|
| Focus Search | Click search box |
| Clear Search | Click Clear button |
| Upload File | Click Upload button |
| Export | Click respective export button |

### 📊 Status Quick Reference

| What You See | What It Means | What To Do |
|--------------|---------------|------------|
| ⏳ Pending | Not assembled yet | Click to mark assembled |
| ✓ Assembled | Already done | Click to unmark if error |
| 4/6 Assembled | Partial completion | Continue assembling rest |
| 🟢 Green Export | Completed parts | Share with management |
| 🟡 Yellow Export | Stock shortage | Share with stock team |

---

## 12. Getting Help

### Support Resources

📧 **Email Support:** [Contact your IT admin/team lead]  
📞 **Phone Support:** [Internal extension/number]  
💬 **Team Chat:** [Your company's messaging platform]

### Reporting Issues

When reporting problems, include:
1. What you were trying to do
2. What happened instead
3. Browser you're using
4. Screenshot (if possible)

### Training

New users should:
1. Read this guide (15 minutes)
2. Practice with sample BOM (10 minutes)
3. Try real assembly with supervision (30 minutes)

---

## 13. Conclusion

**Congratulations!** You now know how to use the BOM Assembly Tracker effectively.

**Remember:**
- ✅ Upload BOM files
- ✅ Mark parts as you assemble
- ✅ Export reports daily
- ✅ Share pending parts (yellow) with stock team

**Benefits You'll Experience:**
- 📝 No more paper tracking
- ⏱️ Faster progress monitoring
- 📊 Professional reports
- 🎯 Better stock management
- 💾 Digital records

**Need help?** Refer to this guide or contact your team lead.

---

**Happy Assembling! 🔧⚙️✅**

---

**User Guide Version:** 1.0.0  
**Last Updated:** December 8, 2025  
**Prepared By:** BOM Tracker Development Team
