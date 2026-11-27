"""Optional CLI utility to seed initial internships into PostgreSQL."""

from sqlalchemy import func, select

from app.db.session import DatabaseNotConfiguredError, get_session_factory
from app.models.internship import Internship

INITIAL_INTERNSHIPS = [
    {
        "title": "Frontend Engineering Intern",
        "company": "Northstar Cloud",
        "location": "Bengaluru",
        "description": (
            "Join the Northstar Cloud web platform team for a 12-week summer internship "
            "focused on building fast, responsive dashboard interfaces with React and TypeScript."
        ),
        "required_skills": ["React", "TypeScript", "Tailwind CSS", "Git", "REST APIs"],
        "category": "Software Engineering",
        "internship_type": "Hybrid",
        "duration": "12 weeks",
        "is_active": True,
    },
    {
        "title": "Backend API Intern (Python & FastAPI)",
        "company": "Veridian Labs",
        "location": "Remote",
        "description": (
            "Author typed FastAPI routes, Pydantic schemas, and PostgreSQL queries for "
            "student credential verification workflows."
        ),
        "required_skills": ["Python", "FastAPI", "PostgreSQL", "SQL", "Pytest"],
        "category": "Software Engineering",
        "internship_type": "Remote",
        "duration": "16 weeks",
        "is_active": True,
    },
    {
        "title": "Product Design Intern",
        "company": "LatticeWorks Studio",
        "location": "Mumbai",
        "description": (
            "Partner with product designers to research student workflows, build clickable "
            "Figma prototypes, and maintain accessible design system tokens."
        ),
        "required_skills": ["Figma", "User Research", "Wireframing", "Design Systems"],
        "category": "Product Design",
        "internship_type": "Hybrid",
        "duration": "10 weeks",
        "is_active": True,
    },
    {
        "title": "Data Science & Analytics Intern",
        "company": "Crestline Mobility",
        "location": "Hyderabad",
        "description": (
            "Clean and analyze transit telemetry using Python and SQL to support operational "
            "forecasting models and KPI reporting."
        ),
        "required_skills": ["Python", "SQL", "Pandas", "Statistics", "Data Visualization"],
        "category": "Data Science",
        "internship_type": "On-site",
        "duration": "12 weeks",
        "is_active": True,
    },
    {
        "title": "Associate Product Management Intern",
        "company": "HarborPay",
        "location": "Remote",
        "description": (
            "Partner with product managers across discovery, structured requirement writing, "
            "and onboarding funnel analytics."
        ),
        "required_skills": ["Product Specs", "SQL", "User Interviews", "Analytics", "Roadmapping"],
        "category": "Product Management",
        "internship_type": "Remote",
        "duration": "12 weeks",
        "is_active": True,
    },
    {
        "title": "Full-Stack Software Intern",
        "company": "Kestrel AI Systems",
        "location": "Austin",
        "description": (
            "Ship end-to-end features spanning React interfaces and Python microservices "
            "with structured validation and automated tests."
        ),
        "required_skills": ["TypeScript", "React", "Python", "PostgreSQL", "Docker"],
        "category": "Software Engineering",
        "internship_type": "On-site",
        "duration": "14 weeks",
        "is_active": True,
    },
    {
        "title": "Product Marketing & Growth Intern",
        "company": "Clearview EdTech",
        "location": "New York",
        "description": (
            "Craft campaign copy, coordinate campus workshops, and measure student sign-up "
            "conversion performance."
        ),
        "required_skills": ["Copywriting", "Campaign Analytics", "SEO", "Content Strategy", "Spreadsheets"],
        "category": "Marketing & Growth",
        "internship_type": "Hybrid",
        "duration": "10 weeks",
        "is_active": True,
    },
    {
        "title": "Applied Machine Learning Intern",
        "company": "Solstice Health",
        "location": "Remote",
        "description": (
            "Benchmark NLP classification pipelines in Python and collaborate on lightweight "
            "FastAPI inference wrappers."
        ),
        "required_skills": ["Python", "Scikit-Learn", "NLP", "PyTorch", "FastAPI"],
        "category": "Data Science",
        "internship_type": "Remote",
        "duration": "16 weeks",
        "is_active": True,
    },
]


def seed_internships() -> None:
    session_factory = get_session_factory()
    if session_factory is None:
        raise DatabaseNotConfiguredError(
            "Database is not configured. Set DATABASE_URL or POSTGRES_* variables in .env."
        )

    db = session_factory()
    try:
        existing_count = db.execute(select(func.count(Internship.id))).scalar_one()
        if existing_count > 0:
            print(f"Skipping seed: {existing_count} internship(s) already exist.")
            return

        for item in INITIAL_INTERNSHIPS:
            db.add(Internship(**item))
        db.commit()
        print(f"Seeded {len(INITIAL_INTERNSHIPS)} internships.")
    finally:
        db.close()


if __name__ == "__main__":
    seed_internships()
