import pandas as pd
import json

def main():
    df = pd.read_csv("/Users/mikaeel/.gemini/antigravity/scratch/blueinvest_2026/BlueInvest_Africa_2026_FINAL.csv")
    
    with open("/Users/mikaeel/.gemini/antigravity/scratch/blueinvest_2026/bia_stage2_full.json") as f:
        stage2 = json.load(f)
    
    # lookup abstract
    lookup = {a.get("company_name", ""): a.get("abstract", "") for a in stage2}
    
    # Process ventures
    ventures = []
    
    for _, row in df.iterrows():
        status = row.get("Selection Status", "")
        if "SELECTED TOP 60" in status:
            tier = "SELECTED"
        elif "PASSED POOL, NOT TOP 120" in status:
            tier = "OUT OF SCOPE" # Failed gate, but > 60 score
        elif "REJECTED" in status:
            if "fail" in str(row.get("Gate: Blue Economy", "")).lower():
                tier = "OUT OF SCOPE"
            else:
                tier = "REJECTED"
        else:
            tier = "UNKNOWN"
            
        is_selected = tier == "SELECTED"
        
        name = str(row.get("Company Name", "Unknown"))
        abs_text = str(lookup.get(name, "")).strip().replace("\n", " ")
        
        blank_markers = ['no description', 'not specified', 'no abstract', 'unknown']
        if len(abs_text) < 15 or any(m in abs_text.lower() for m in blank_markers):
            liner = "No project description provided."
        else:
            first_sentence = abs_text.split('.')[0] + '.'
            if len(first_sentence) < 30 and len(abs_text.split('.')) > 1:
                first_sentence = abs_text.split('.')[0] + '.' + abs_text.split('.')[1] + '.'
            liner = first_sentence

        # Clean up funding/investment using "USD" prefix assumption since they are amounts unless stated otherwise
        funding = str(row.get("Funding Raised (USD)", "")).replace("nan", "")
        if funding and not funding.strip().startswith("$") and any(c.isdigit() for c in funding):
            if not any(c.lower() in "abcdefghijklmnopqrstuvwxyz" for c in funding):
                funding = "$" + funding
            
        investment = str(row.get("Investment Sought (USD)", "")).replace("nan", "")
        if investment and not investment.strip().startswith("$") and any(c.isdigit() for c in investment):
            if not any(c.lower() in "abcdefghijklmnopqrstuvwxyz" for c in investment):
                investment = "$" + investment
            
        v = {
            "id": str(row.get("Applicant ID", "")),
            "name": name,
            "project_title": str(row.get("Project Title", "")),
            "category": str(row.get("Thematic Area", "Other")),
            "tier": tier,
            "is_selected": is_selected,
            "liner": liner,
            "overall_score": float(row.get("Calibrated Total Score", 0) if pd.notna(row.get("Calibrated Total Score")) else 0),
            "score_technical": float(row.get("Tech/Robustness Score (30)", 0) if pd.notna(row.get("Tech/Robustness Score (30)")) else 0),
            "score_market": float(row.get("Market/Value Score (30)", 0) if pd.notna(row.get("Market/Value Score (30)")) else 0),
            "score_financial": float(row.get("Financial Score (20)", 0) if pd.notna(row.get("Financial Score (20)")) else 0),
            "score_team": float(row.get("Team/Mgmt Score (20)", 0) if pd.notna(row.get("Team/Mgmt Score (20)")) else 0),
            "gate_blue": str(row.get("Gate: Blue Economy", "")),
            "gate_sustainability": str(row.get("Gate: Sustainability", "")),
            "trl": str(row.get("TRL", "")).replace("nan", "N/A"),
            "funding": funding,
            "investment": investment,
            "strengths": str(row.get("Key Strengths", "")).replace("nan", ""),
            "weaknesses": str(row.get("Key Weaknesses/Risks", "")).replace("nan", ""),
            "rationale_calibration": str(row.get("Calibration Rationale", "")).replace("nan", ""),
            "sdgs": str(row.get("SDGs", "")).replace("nan", "")
        }
        ventures.append(v)
        
    total_applicants = len(df)
    total_screened = len(df[df["Original Stage 2 Score"] > 0]) # Exclude blank/incomplete
    total_selected = len([v for v in ventures if v["is_selected"]])
    total_rejected = total_screened - total_selected
    
    categories = df[df["Original Stage 2 Score"] > 0]["Thematic Area"].value_counts().to_dict()
    
    data = {
        "metadata": {
            "total_applicants": total_applicants,
            "total_screened_valid": total_screened,
            "total_selected": total_selected,
            "total_rejected": total_rejected,
            "categories": categories
        },
        "ventures": ventures
    }
    
    with open("data.json", "w") as f:
        json.dump(data, f, indent=2)
        
    print(f"Exported data.json with {len(ventures)} ventures.")

if __name__ == "__main__":
    main()
