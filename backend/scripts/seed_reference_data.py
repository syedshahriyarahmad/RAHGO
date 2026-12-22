"""Seed only country reference data and candidate provider sources.

This script does not seed real universities or opportunities. It is safe to run
repeatedly because it uses stable country codes and canonical source URLs.
"""
from __future__ import annotations

from sqlalchemy import select

from app.database import get_session_factory
from app.models import Country, Language, Source

COUNTRIES = [
    ("DE","Germany","Europe"),("IT","Italy","Europe"),("FR","France","Europe"),("HU","Hungary","Europe"),("RO","Romania","Europe"),("PL","Poland","Europe"),("PT","Portugal","Europe"),("ES","Spain","Europe"),("SE","Sweden","Europe"),("FI","Finland","Europe"),("NO","Norway","Europe"),("DK","Denmark","Europe"),("NL","Netherlands","Europe"),("BE","Belgium","Europe"),("AT","Austria","Europe"),("CH","Switzerland","Europe"),("IE","Ireland","Europe"),("GB","United Kingdom","Europe"),("CZ","Czech Republic","Europe"),("SK","Slovakia","Europe"),("SI","Slovenia","Europe"),("LT","Lithuania","Europe"),("LV","Latvia","Europe"),("EE","Estonia","Europe"),("RU","Russia","Europe"),("TR","Türkiye","Europe"),
    ("CN","China","Asia"),("JP","Japan","Asia"),("KR","South Korea","Asia"),("MY","Malaysia","Asia"),("ID","Indonesia","Asia"),("TH","Thailand","Asia"),("SG","Singapore","Asia"),("IN","India","Asia"),("PK","Pakistan","Asia"),("KZ","Kazakhstan","Asia"),("SA","Saudi Arabia","Asia"),("AE","United Arab Emirates","Asia"),("QA","Qatar","Asia"),("OM","Oman","Asia"),("AZ","Azerbaijan","Asia"),("UZ","Uzbekistan","Asia"),
    ("US","United States","North America"),("CA","Canada","North America"),("MX","Mexico","North America"),
    ("BR","Brazil","South America"),("AR","Argentina","South America"),("CL","Chile","South America"),("CO","Colombia","South America"),("UY","Uruguay","South America"),
    ("ZA","South Africa","Africa"),("EG","Egypt","Africa"),("MA","Morocco","Africa"),("TN","Tunisia","Africa"),("MU","Mauritius","Africa"),("KE","Kenya","Africa"),("NG","Nigeria","Africa"),("GH","Ghana","Africa"),("RW","Rwanda","Africa"),
    ("AU","Australia","Oceania"),("NZ","New Zealand","Oceania"),
]

SOURCES = [
    ("HEC Pakistan","https://www.hec.gov.pk/","hec.gov.pk","scholarship,admission","manual"),
    ("DAAD","https://www.daad.de/","daad.de","scholarship,research","manual"),
    ("DAAD Pakistan","https://www.daad.pk/","daad.pk","scholarship","manual"),
    ("Türkiye Scholarships","https://www.turkiyeburslari.gov.tr/","turkiyeburslari.gov.tr","scholarship","manual"),
    ("Stipendium Hungaricum","https://stipendiumhungaricum.hu/","stipendiumhungaricum.hu","scholarship","manual"),
    ("Erasmus+","https://erasmus-plus.ec.europa.eu/","erasmus-plus.ec.europa.eu","scholarship,exchange","manual"),
    ("European Commission Education","https://education.ec.europa.eu/","education.ec.europa.eu","scholarship,admission","manual"),
    ("National Jobs Portal Pakistan","https://njp.gov.pk/","njp.gov.pk","pakistan_jobs","manual"),
    ("FPSC","https://www.fpsc.gov.pk/","fpsc.gov.pk","pakistan_jobs","manual"),
    ("PPSC","https://www.ppsc.gop.pk/","ppsc.gop.pk","pakistan_jobs","manual"),
    ("KPPSC","https://www.kppsc.gov.pk/","kppsc.gov.pk","pakistan_jobs","manual"),
    ("SPSC","https://www.spsc.gov.pk/","spsc.gov.pk","pakistan_jobs","manual"),
    ("BPSC","https://www.bpsc.gob.pk/","bpsc.gob.pk","pakistan_jobs","manual"),
    ("UN Careers","https://careers.un.org/","careers.un.org","international_jobs,internship","manual"),
    ("UN Volunteers","https://www.unv.org/","unv.org","volunteering","manual"),
    ("World Bank Careers","https://www.worldbank.org/en/about/careers","worldbank.org","international_jobs,internship","manual"),
    ("International Labour Organization","https://www.ilo.org/","ilo.org","international_jobs","manual"),
    ("EURAXESS Jobs","https://euraxess.ec.europa.eu/jobs/search","euraxess.ec.europa.eu","research,fellowship,job","manual"),
    ("Chevening","https://www.chevening.org/scholarships/","chevening.org","scholarship,fellowship","manual"),
]

def main() -> None:
    factory = get_session_factory()
    with factory() as session:
        for code, name, region in COUNTRIES:
            record = session.get(Country, code)
            if record is None:
                session.add(Country(country_code=code, name=name, region=region))
        for name, url, domain, coverage, method in SOURCES:
            record = session.scalar(select(Source).where(Source.canonical_url == url))
            if record is None:
                session.add(Source(
                    name=name, canonical_url=url, domain=domain,
                    source_type="official_provider_or_government_portal",
                    collection_method=method, category_coverage=coverage.split(","),
                    permission_status="not_reviewed", approval_status="pending_review",
                    health_status="not_tested",
                    notes="Candidate only. Admin must review terms, robots rules, feed/API options and allowed collection method before enabling."
                ))

        languages = [
            ("en", "English", "ltr"), ("ur", "Urdu", "rtl"),
            ("ar", "Arabic", "rtl"), ("fr", "French", "ltr"),
            ("es", "Spanish", "ltr"), ("tr", "Turkish", "ltr"),
            ("de", "German", "ltr"), ("it", "Italian", "ltr"),
            ("ru", "Russian", "ltr"), ("zh", "Chinese", "ltr"),
        ]
        for code, name, direction in languages:
            language = session.get(Language, code)
            if language is None:
                session.add(Language(
                    code=code, name=name, direction=direction,
                    is_enabled=(code == "en"),
                ))
        # DAAD's primary online systems were reported offline after an incident
        # on 17 December 2026. Seed it as paused until the provider confirms restoration.
        daad = session.scalar(select(Source).where(Source.canonical_url == "https://www.daad.de/"))
        if daad is not None:
            daad.approval_status = "paused"
            daad.health_status = "paused"
            daad.notes = "Paused: official DAAD incident notice reported systems offline after a cyber incident on 17 December 2026. Recheck the provider's current service notice before re-approval."
        session.commit()
        print(f"Seeded or confirmed {len(COUNTRIES)} country references, {len(SOURCES)} source candidates and 10 launch languages.")

if __name__ == "__main__":
    main()
