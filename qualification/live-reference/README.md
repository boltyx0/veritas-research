# Public development live references

A separately delegated Codex examiner selected two of the twelve public live tasks for a source-capture exercise. The common cutoff was **2026-12-06 07:07:04 UTC**. Retrieval through the web tool took place between that instant and **07:07:40 UTC**. The reference file contains the original questions, expected facets, official URLs, page and table locators, short excerpts and individual SHA-256 hashes. The two cases produced zero model responses and received zero human grades. [Reference data](public-development.json)

| Case | Reference at cutoff | Sources |
|---|---|---|
| lw06 · Paris Agreement | Adoption was 12 December 2015. General and Canadian entry into force were both 4 November 2016. Canada deposited its ratification on 5 October 2016. | [Depositary record](https://treaties.un.org/Pages/ViewDetails.aspx?chapter=27&clang=_en&mtdsg_no=XXVII-7-d&src=TREATY) · [Notification dated 5 October 2016](https://treaties.un.org/doc/Publication/CN/2016/cn.735.2016-Eng.pdf) · [Canadian participant row in record 54113](https://treaties.un.org/Pages/showDetails.aspx?clang=_en&objid=0800000280458f37) |
| lw09 · Lunar eclipse | The most recent elapsed total eclipse in the catalog was 3 March 2026. Greatest eclipse was 11:34:52 Dynamical Time (TD). The later August eclipse was partial, and the next listed event fell after the cutoff. | [NASA catalog](https://eclipse.gsfc.nasa.gov/LEcat5/LE2001-2100.html) · [Column and eclipse-type definitions](https://eclipse.gsfc.nasa.gov/LEcat5/LEcatkey.html) |

From the repository root, verify the saved excerpts and their links to the question facets with this offline command.

```sh
node qualification/live-reference/check.mjs
```

The check covers eleven excerpts across five official pages. Its hashes identify the UTF-8 bytes of the exact saved strings. The web tool provided rendered text and may serve cached copies. Full HTML, original PDF bytes, source-origin response headers and historical server state are outside this capture. The UN sources share a depositary system, and the NASA catalog and legend share a calculation project. The astronomy reference evaluates what the catalog predicted for an elapsed date. Independent observation would require another source.

This small public cohort is suitable for checking retrieval, time interpretation and grading instructions. Every answer and source is visible to future evaluators. Any new acquisition after a source revision or a change of cutoff should receive its own identity.
