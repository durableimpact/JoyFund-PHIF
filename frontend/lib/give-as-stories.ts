import { giveAsCommunities } from "@/lib/give-as-communities";

type CommunitySlug = (typeof giveAsCommunities)[number]["slug"];

interface CommunityStory {
  heading?: string;
  paragraphs: string[];
}

const story = (content: string, heading?: string): CommunityStory => ({
  heading,
  paragraphs: content
    .trim()
    .split(/\r?\n/)
    .map((paragraph) => paragraph.trim())
    .filter(Boolean),
});

export const giveAsStories: Partial<Record<CommunitySlug, CommunityStory>> = {
  diaspora: story(`
**Participate in Community-Led Development by Helping to Reduce Maternal and Newborn Mortality Back Home.**
For generations, Cameroonians living abroad have contributed to the well-being of their families and communities back home. Through remittances, hometown associations, cultural networks and collective acts of generosity, the diaspora continues to play an important role in Cameroon's development. Yet many vulnerable pregnant women back home continue to face financial and practical barriers to essential maternal and newborn healthcare. According to Cameroon's Ministry of Public Health, in the third quarter of 2025, nearly one in three expected pregnant women did not attend antenatal care, while 45% of women delivered without skilled birth attendance. Cameroon also reported 232 maternal deaths per 100,000 live births during the same period. Behind these statistics are mothers, newborns, families and communities. The challenge is not only whether maternal healthcare services exist. It is whether every pregnant woman can afford and reach these services when she needs them.
Through JoyFund, we are creating an opportunity to organise a small part of the generosity that already exists within the Cameroonian diaspora into a structured, community-powered maternal and newborn healthcare financing mechanism. Our digital giving platform brings together contributions from individuals, families, diaspora associations and other networks into a common healthcare financing pool. Vulnerable pregnant women and their healthcare needs are verified, supported medical bills are paid directly to healthcare facilities, and approved transport assistance is provided to beneficiaries.
By bringing our individual and collective contributions together, we can help vulnerable pregnant women overcome financial and last-mile barriers to essential healthcare, from pregnancy through childbirth and the first 42 days after birth. Beyond supporting individual mothers and newborns, we can strengthen community solidarity, expand the diaspora's contribution to social welfare and demonstrate the power of community-led development in Cameroon.
We invite Cameroonians living abroad, diaspora associations, hometown development associations, families and friends of Cameroon to become part of this collective effort. Contribute whatever you can afford, mobilise your networks and encourage your community to support this shared cause. Together, we can build on our existing culture of giving to help protect the lives of mothers and newborns back home.
**Your Home. Your People. Your Impact.**
**Your Joy Saves Lives!**

`),
  corporate: story(
`Businesses are not only engines of economic growth and employment creation; they are also important partners in the sustainable development of the communities in which they operate. In Cameroon, many vulnerable pregnant women continue to face financial and last-mile barriers to essential maternal and newborn healthcare. In the third quarter of 2025, nearly one in three expected pregnant women did not attend antenatal care, while 45% of women delivered without skilled birth attendance. Addressing these challenges requires collective action. Through Corporate Social Responsibility (CSR), businesses operating in Cameroon can mobilise additional local resources to complement government efforts and development assistance.
JoyFund provides businesses with a structured, community-powered and technology-enabled mechanism through which they can channel part of their corporate social investment resources towards maternal and newborn healthcare. Through our digital giving platform, contributions from businesses of different sizes are brought together into a common healthcare financing pool. Beneficiaries and their healthcare needs are verified, supported medical bills are paid directly to healthcare facilities, and approved transport assistance is provided to beneficiaries. Transparent financial and impact reporting helps businesses understand how their contributions are used and the difference they make.
Through collective corporate giving, we can help vulnerable pregnant women overcome financial and last-mile barriers to essential healthcare, from pregnancy through childbirth and the first 42 days after birth. Beyond supporting mothers and newborns, businesses can strengthen their relationships with communities, demonstrate responsible corporate citizenship and contribute to Sustainable Development Goal 3 – Good Health and Well-being. Together, we can demonstrate the potential of corporate social investment as a complementary source of local development financing in Cameroon.
We invite small, medium-sized and large businesses, corporate foundations and business associations operating in Cameroon to integrate maternal and newborn healthcare into their corporate social investment priorities. Make a one-off or recurring contribution, mobilise your employees and business networks, or establish a long-term partnership with JoyFund. Regardless of the size of your business, you have an opportunity to contribute to meaningful and sustainable community development.

**Responsible Businesses. Healthier Communities. Sustainable Impact.**
**JoyFund – Your Joy Saves Lives!**
`, "Advance Community-Led Development Through Corporate Social Responsibility by Supporting Mothers and Newborns.",
  ),
  alumni: story(
    `
For decades, alumni associations in Cameroon have demonstrated the transformative power of collective giving. Built on shared experiences, trust, solidarity and compassion, these communities mobilise financial resources, time and expertise to support their members, develop their alma maters and improve the well-being of wider society. From providing scholarships and constructing classrooms to supporting healthcare facilities and improving access to clean water, alumni associations have demonstrated that meaningful development can be driven by communities themselves. Yet, the potential of alumni giving as a source of local development financing remains largely underutilised. Today, many vulnerable pregnant women in Cameroon continue to face financial and last-mile barriers to essential maternal and newborn healthcare. This presents another opportunity for alumni communities to extend their culture of solidarity and collective giving towards a life-saving cause.
Inspired by research on alumni giving and locally-led development in Cameroon, JoyFund provides a structured, community-powered and technology-enabled mechanism through which alumni associations can collectively support maternal and newborn healthcare. Through our digital giving platform, alumni groups and their members, both at home and in the diaspora, can pool financial contributions to support vulnerable pregnant women and their newborns. Beneficiaries and their healthcare needs are verified, supported medical bills are paid directly to healthcare facilities, and transparent reporting enables contributors to see the impact of their generosity.
By harnessing the collective resources of alumni communities, we can help vulnerable pregnant women access essential healthcare from pregnancy through childbirth and the first 42 days after birth. Together, we can demonstrate that alumni giving is not only a means of strengthening solidarity among former schoolmates but also a powerful instrument for locally-led development, sustainable healthcare financing and social transformation.
We invite alumni associations, ex-student associations, graduating batches and their local and international chapters to make maternal and newborn healthcare part of their philanthropic agenda. Make an individual or collective contribution, dedicate part of your alumni celebrations to this cause, or establish a long-term partnership with JoyFund. Let us extend the solidarity that binds us as former schoolmates to mothers and newborns in need.
Shared Memories. Collective Giving. Lasting Impact.
JoyFund – Your Joy Saves Lives!


`,
    "Harnessing the Power of Alumni Giving to Support Mothers and Newborns",
  ),
  christian: story(
    `As Christians, serving the vulnerable and underprivileged is a core expression of our love for God. The Bible teaches us that every human being is created in God's image (Genesis 1:27) and reminds us that faith must be accompanied by practical action (James 2:15–17). Yet, despite decades of progress in reducing maternal and newborn mortality, many vulnerable pregnant women in Cameroon continue to struggle to afford essential medical consultations, examinations, medicines, transport to healthcare facilities and safe delivery. With limited public healthcare financing and declining international development assistance, Christian communities have an opportunity to be part of the solution.
The story of the Good Samaritan (Luke 10:25–37) speaks particularly to what JoyFund seeks to achieve. The Samaritan did not simply express sympathy; he cared for the wounded traveller and paid for his continued care. Through JoyFund, we seek to organise a small part of the generosity that already exists within Christian communities into a structured, community-powered maternal and newborn healthcare financing mechanism. Our digital giving platform enables churches, Christian associations, families and individuals to collectively finance verified healthcare needs, with approved medical bills paid directly to healthcare facilities.
Through our collective generosity, we can help vulnerable pregnant women overcome financial and last-mile barriers to essential healthcare, from pregnancy through childbirth and the first 42 days after birth. Together, we can turn our faith and love for God into practical action, strengthen Christian solidarity and contribute to community-led development in Cameroon.
We invite church leaders, Christian associations, families and individuals to make maternal and newborn healthcare part of their Christian giving commitments. Imagine churches dedicating a day each year to mobilising contributions for maternal and newborn healthcare. Imagine Christians dedicating a small part of their weddings, birthdays, baptisms, graduations, promotions and other celebrations of God's blessings to supporting vulnerable mothers and newborns. We do not need to be wealthy to demonstrate God's love. As Jesus reminds us in Matthew 25:40, whatever we do for the least among us, we do for Him. Remember the Good Samaritan. He did not only feel compassion. He paid for care.
Let Your Faith Inspire Action. Let Your Love Save Lives.
JoyFund – Your Joy Saves Lives!

`,
    "Live the Gospel Through Giving and Help Save the Lives of Mothers and Newborns.",
  ),
  muslim: story(
`In Islam, caring for one another is an expression of faith, compassion and shared responsibility. When families face hardship, we contribute. During Ramadan, we give to those in need. When Allah blesses us with something good, we share with others. This culture of solidarity reflects the Islamic principle of Takaful — mutual support and shared responsibility. Yet, many vulnerable pregnant women in Cameroon continue to struggle to afford essential medical consultations, examinations, medicines, transport to healthcare facilities and safe delivery. Sometimes, while families search for financial assistance, precious time is lost. Allah reminds us in Surah Al-Ma'idah (5:32) of the immense value of saving a human life. The Prophet Muhammad (peace be upon him) also taught us that charity does not decrease wealth.
Through JoyFund, we seek to organise a small part of the generosity that already exists within Muslim communities into a structured, community-powered maternal and newborn healthcare financing mechanism. Our digital giving platform enables individuals, families, mosques and Muslim associations to collectively mobilise voluntary Sadaqah, alongside eligible Zakat contributions administered in accordance with Islamic principles. Beneficiaries and their healthcare needs are verified, supported medical bills are paid directly to healthcare facilities, and transparent reporting promotes accountability.
Through our collective generosity, we can help vulnerable pregnant women overcome financial and last-mile barriers to essential healthcare, from pregnancy through childbirth and the first 42 days after birth. Beyond supporting mothers and newborns, we can strengthen community solidarity and demonstrate the contribution of Islamic philanthropy to community-led development in Cameroon.
We invite Imams, mosque leaders, Muslim associations, families and individuals to make maternal and newborn healthcare part of their philanthropic commitments. Contribute through Sadaqah, eligible Zakat, or dedicate part of your wedding celebrations, naming ceremonies and other joyful occasions to this shared cause. Let our faith inspire generosity. Let our generosity relieve suffering. And let our compassion help save lives. May Allah accept our charity, ease the burdens of vulnerable families and protect our mothers and newborns. Ameen!
Faith. Compassion. Collective Impact.
JoyFund – Your Joy Saves Lives!

`, "Give Through Sadaqah and Zakat to Support Mothers and Newborns.",
),
family: story(`
  One of Africa's greatest assets is its culture of solidarity and collective giving. Across Cameroon, extended families, cultural associations, Njangi groups and other community networks regularly mobilise resources to support one another in moments of joy and difficulty. This tradition reflects the African philosophy of Ubuntu — recognising that our well-being is interconnected and that we have a shared responsibility towards one another. Yet, many vulnerable pregnant women in our communities continue to struggle to afford essential medical consultations, examinations, medicines, transport to healthcare facilities and safe delivery. With limited public healthcare financing, our existing community solidarity mechanisms represent an important opportunity to complement other sources of healthcare financing.
Through JoyFund, we seek to organise a small part of the generosity that already exists within our families and community networks into a structured, community-powered maternal and newborn healthcare financing mechanism. Our digital giving platform enables families, cultural associations, Njangi groups, professional associations and other formal and informal community networks to collectively support vulnerable pregnant women and their newborns. Beneficiaries and their healthcare needs are verified, approved medical bills are paid directly to healthcare facilities, and transparent reporting enables contributors to see the impact of their generosity.
Through our collective generosity, we can help vulnerable pregnant women overcome financial and last-mile barriers to essential healthcare, from pregnancy through childbirth and the first 42 days after birth. Together, we can strengthen our culture of solidarity, mobilise local resources and demonstrate the power of African philanthropy in advancing community-led development.
We invite families, associations and other community groups to make maternal and newborn healthcare part of their collective giving agenda.Imagine an extended family dedicating part of its annual reunion contributions to supporting vulnerable mothers. Imagine a Njangi group mobilising voluntary contributions during its regular meetings or a cultural association dedicating part of its annual celebrations to this shared cause. Every contribution, however small, can make a meaningful difference when combined with the generosity of others. Let us extend the solidarity that binds us together to mothers and newborns in need.
Our communities. Our Resources. Our Shared Impact.
JoyFund – Your Joy Saves Lives!

`, "Harness the Power of Family and Community Solidarity to Support Mothers and Newborns.",
),
};
