import pytest

from job_goblin import legitimacy
from job_goblin.models import JobIn, is_internship_title


def mk(**k):
    base = dict(source="kalibrr", title="Software Engineer Intern", company="Acme Corp",
                url="https://www.acme.com/careers/1",
                description="Join our team and build real products with mentors. " * 5)
    base.update(k)
    return JobIn(**base)


def codes(job, cfg=None, repost=0):
    return {f.code for f in legitimacy.assess(job, cfg or {}, repost).flags}


@pytest.mark.parametrize("source,tier", [
    ("greenhouse", "verified"), ("lever", "verified"), ("ashby", "verified"),
    ("workable", "verified"), ("smartrecruiters", "verified"),
    ("kalibrr", "listed"), ("jobstreet", "listed"), ("indeed", "listed"),
    ("glassdoor", "listed"), ("remoteok", "listed"), ("nonsense", "unverified")])
def test_source_tiers(source, tier):
    assert legitimacy.assess(mk(source=source), {}).tier == tier


@pytest.mark.parametrize("text", [
    "A registration fee of PHP 500 is required.", "Pay a training fee to start.",
    "Processing fee applies.", "Deposit of 1000 pesos needed for the starter kit."])
def test_fee_request_raised(text):
    assert "fee_request" in codes(mk(description=text + " " + "x" * 200))


@pytest.mark.parametrize("text", [
    "No registration fee.", "No fees required.", "Zero deposit.", "Free of any fee."])
def test_fee_request_not_raised_for_negated(text):
    assert "fee_request" not in codes(mk(description=text + " " + "x" * 200))


def test_messaging_only():
    d = "Message us on Telegram to apply. " + "x" * 200
    assert "messaging_only" in codes(mk(url="https://unknown-site.xyz/j", description=d))
    assert "messaging_only" not in codes(mk(source="greenhouse", url="https://boards.greenhouse.io/a/1", description=d))
    assert "messaging_only" not in codes(mk(url="https://unknown-site.xyz/j", description=d + " Email hr@acme.ph"))


def test_sensitive_docs():
    assert "sensitive_docs" in codes(mk(description="Please send a photo of your government ID and bank account number. " + "x" * 200))
    assert "sensitive_docs" not in codes(mk(description="Bring your ID on day one. " + "x" * 200))


def test_shortener_link():
    assert "shortener_link" in codes(mk(url="https://bit.ly/abc"))


def test_free_mail():
    assert "free_mail" in codes(mk(description="Email hr@gmail.com to apply. " + "x" * 200))
    assert "free_mail" not in codes(mk(description="Email hr@acme.ph to apply. " + "x" * 200))


@pytest.mark.parametrize("company", ["Confidential", "", "Hiring Company"])
def test_no_company(company):
    assert "no_company" in codes(mk(company=company))


def test_pay_implausible():
    cfg = {}
    assert "pay_implausible" in codes(mk(salary_max=60000, currency="PHP", salary_period="monthly"), cfg)
    assert "pay_implausible" not in codes(mk(salary_max=60000, currency="PHP", salary_period=""), cfg)
    assert "pay_implausible" in codes(mk(salary_max=1500, currency="USD", salary_period="monthly"), cfg)
    assert "pay_implausible" not in codes(mk(salary_max=0, currency="PHP", salary_period="monthly"), cfg)
    assert "pay_implausible" not in codes(mk(salary_max=60000, currency="", salary_period="monthly"), cfg)
    assert "pay_implausible" not in codes(mk(title="Senior Engineer", salary_max=60000, currency="PHP", salary_period="monthly"), cfg)
    assert "pay_implausible" in codes(mk(salary_max=720000, currency="PHP", salary_period="yearly"), cfg)


def test_domain_checks():
    assert "domain_mismatch" in codes(mk(url="https://random-jobs.xyz/1"))
    assert "domain_mismatch" not in codes(mk(url="https://acme.com/careers"))
    assert "domain_mismatch" not in codes(mk(url="https://boards.greenhouse.io/x/1"))
    assert "insecure_link" in codes(mk(url="http://acme.com/x"))


def test_thin_and_repost():
    assert "thin_description" in codes(mk(description="Short."))
    assert "repost_spam" in codes(mk(), repost=3)
    assert "repost_spam" not in codes(mk(), repost=2)


def test_clean_job_has_no_flags():
    assert codes(mk()) == set()


def test_severities():
    a = legitimacy.assess(mk(url="https://bit.ly/a", description="Hi hr@gmail.com"), {})
    sev = {f.code: f.severity for f in a.flags}
    assert sev["shortener_link"] == "hard" and sev["free_mail"] == "soft"
    assert all(f.reason for f in a.flags)


def test_hostile_input_never_raises():
    legitimacy.assess(mk(description=""), {})
    legitimacy.assess(mk(description="a" * 1_000_000), {})
    legitimacy.assess(mk(title="<script>x</script>", company="<b>x</b>"), {})
    legitimacy.assess(mk(url="not a url"), {})
    legitimacy.assess(mk(url=""), {})


def test_fingerprint_ignores_case_and_spacing():
    f = legitimacy.description_fingerprint
    assert f("Hello   World!") == f("hello world!")
    assert f("a") != f("b")


@pytest.mark.parametrize("title", [
    "Software Engineer Intern", "OJT Developer", "IT Practicum", "Co-op Student",
    "Apprentice Developer", "Work Immersion"])
def test_internship_titles(title):
    assert is_internship_title(title)


@pytest.mark.parametrize("title", [
    "Management Trainee", "Graduate Program Engineer", "Internal Tools Engineer"])
def test_not_internship_titles(title):
    assert not is_internship_title(title)


# ---- final-review fix pass

PAD = " " + "Great mentors and real projects. " * 8


@pytest.mark.parametrize("text", [
    "Acme will never ask you to pay a fee during the hiring process.",
    "We do not charge any application fees.",
    "we never charge registration fees or ask for deposits",
    "Does not require any processing fee.",
    "calculate transaction processing fees for merchants",
    "deposit products and bank deposit reconciliation",
    "Payroll via direct deposit",
    "Company shoulders pre-employment medical fees",
    "We cover all training fees",
    "Accounting: prepayments, deposits, deferred revenue"])
def test_fee_request_not_raised_for_legit_text(text):
    assert "fee_request" not in codes(mk(source="greenhouse", url="https://boards.greenhouse.io/a/1", description=text + PAD))


@pytest.mark.parametrize("text", [
    "A one-time fee of PHP 1,500 for the onboarding kit",
    "Reservation fee: 800 pesos via GCash to secure your slot",
    "Send 500 pesos via GCash",
    "pay P500 for your ID",
    "Security deposit of 2000 pesos required",
    "A registration fee of PHP 500 is required."])
def test_fee_request_catches_ph_scam_wording(text):
    assert "fee_request" in codes(mk(description=text + PAD))


@pytest.mark.parametrize("text", [
    "Provide L1 support for ATM and POS terminals.",
    "Upload transaction logs from ATM machines.",
    "Please provide your SSS, TIN and PhilHealth numbers upon hiring.",
    "Provide your bank account details for payroll once hired."])
def test_sensitive_docs_not_raised_for_ordinary_text(text):
    got = codes(mk(description=text + PAD))
    assert "sensitive_docs" not in got and "id_request" not in got


def test_id_copy_is_soft_and_pin_is_hard():
    a = legitimacy.assess(mk(description="Submit your resume and a copy of a valid ID to HR." + PAD), {})
    assert [(f.code, f.severity) for f in a.flags if f.code in ("id_request", "sensitive_docs")] == [("id_request", "soft")]
    assert "sensitive_docs" in codes(mk(description="Send us your ATM PIN to verify. " + PAD))


@pytest.mark.parametrize("source,url", [("kalibrr", "https://www.kalibrr.com/c/x/jobs/1"),
                                        ("jobstreet", "https://ph.jobstreet.com/job/1"),
                                        ("indeed", "https://ph.indeed.com/viewjob?jk=1")])
def test_messaging_only_fires_on_listed_boards(source, url):
    d = "Message us on Viber or Telegram 0917 123 4567 to apply. Earn while you learn!" + PAD
    assert "messaging_only" in codes(mk(source=source, url=url, description=d))


@pytest.mark.parametrize("text", ["Signal processing internship", "Build the Messenger chatbot",
                                  "WhatsApp Business API integration work"])
def test_messaging_words_alone_are_not_a_flag(text):
    assert "messaging_only" not in codes(mk(url="https://unknown-site.xyz/j", description=text + PAD))


def test_unrelated_email_does_not_cancel_messaging_flag():
    d = "Message us on Telegram to apply. Email hr@acme-careers.xyz " + PAD
    assert "messaging_only" in codes(mk(company="Quick Hire", url="https://unknown-site.xyz/j", description=d))


@pytest.mark.parametrize("text", ["a" * 30000, "a." * 15000, "a@" + "b" * 29998, " " * 30000, "pay " * 7500])
def test_hostile_text_is_fast(text):
    import time
    t = time.perf_counter()
    legitimacy.assess(mk(description=text), {})
    assert time.perf_counter() - t < 1.0


def test_teaser_sources_and_empty_text_are_not_flagged_for_being_short():
    assert "thin_description" not in codes(mk(source="jobstreet", description="Developer wanted"))
    counts = legitimacy.repost_counts([mk(company=c, description="") for c in "ABC"])
    assert max(counts.values(), default=0) == 0 or legitimacy.description_fingerprint("") not in counts
