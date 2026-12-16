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
<strong>Participate in Community-Led Development by Helping to Reduce Maternal and Newborn Mortality Back Home.</strong>
For generations, Cameroonians living abroad have contributed to the well-being of their families and communities back home. Through remittances, hometown associations, cultural networks and collective acts of generosity, the diaspora continues to play an important role in Cameroon's development. Yet many vulnerable pregnant women back home continue to face financial and practical barriers to essential maternal and newborn healthcare. According to Cameroon's Ministry of Public Health, in the third quarter of 2025, nearly one in three expected pregnant women did not attend antenatal care, while 45% of women delivered without skilled birth attendance. Cameroon also reported 232 maternal deaths per 100,000 live births during the same period. Behind these statistics are mothers, newborns, families and communities. The challenge is not only whether maternal healthcare services exist. It is whether every pregnant woman can afford and reach these services when she needs them.
Through JoyFund, we are creating an opportunity to organise a small part of the generosity that already exists within the Cameroonian diaspora into a structured, community-powered maternal and newborn healthcare financing mechanism. Our digital giving platform brings together contributions from individuals, families, diaspora associations and other networks into a common healthcare financing pool. Vulnerable pregnant women and their healthcare needs are verified, supported medical bills are paid directly to healthcare facilities, and approved transport assistance is provided to beneficiaries.
By bringing our individual and collective contributions together, we can help vulnerable pregnant women overcome financial and last-mile barriers to essential healthcare, from pregnancy through childbirth and the first 42 days after birth. Beyond supporting individual mothers and newborns, we can strengthen community solidarity, expand the diaspora's contribution to social welfare and demonstrate the power of community-led development in Cameroon.
We invite Cameroonians living abroad, diaspora associations, hometown development associations, families and friends of Cameroon to become part of this collective effort. Contribute whatever you can afford, mobilise your networks and encourage your community to support this shared cause. Together, we can build on our existing culture of giving to help protect the lives of mothers and newborns back home.
<strong>Your Home. Your People. Your Impact.</strong>
<strong>Your Joy Saves Lives!</strong>

`),
  corporate: story(
    `Businesses are not only engines of economic growth and employment creation; they are also important partners in the sustainable development of the communities in which they operate. In Cameroon, many vulnerable pregnant women continue to face financial and last-mile barriers to essential maternal and newborn healthcare. In the third quarter of 2025, nearly one in three expected pregnant women did not attend antenatal care, while 45% of women delivered without skilled birth attendance. Addressing these challenges requires collective action. Through Corporate Social Responsibility (CSR), businesses operating in Cameroon can mobilise additional local resources to complement government efforts and development assistance.
JoyFund provides businesses with a structured, community-powered and technology-enabled mechanism through which they can channel part of their corporate social investment resources towards maternal and newborn healthcare. Through our digital giving platform, contributions from businesses of different sizes are brought together into a common healthcare financing pool. Beneficiaries and their healthcare needs are verified, supported medical bills are paid directly to healthcare facilities, and approved transport assistance is provided to beneficiaries. Transparent financial and impact reporting helps businesses understand how their contributions are used and the difference they make.
Through collective corporate giving, we can help vulnerable pregnant women overcome financial and last-mile barriers to essential healthcare, from pregnancy through childbirth and the first 42 days after birth. Beyond supporting mothers and newborns, businesses can strengthen their relationships with communities, demonstrate responsible corporate citizenship and contribute to Sustainable Development Goal 3 – Good Health and Well-being. Together, we can demonstrate the potential of corporate social investment as a complementary source of local development financing in Cameroon.
We invite small, medium-sized and large businesses, corporate foundations and business associations operating in Cameroon to integrate maternal and newborn healthcare into their corporate social investment priorities. Make a one-off or recurring contribution, mobilise your employees and business networks, or establish a long-term partnership with JoyFund. Regardless of the size of your business, you have an opportunity to contribute to meaningful and sustainable community development.

<strong>Responsible Businesses. Healthier Communities. Sustainable Impact.</strong>
<strong>JoyFund – Your Joy Saves Lives!</strong>
`,
  ),
  alumni: story(
    `
We Share More Than a Place We Once Studied.
There are connections in life that time and distance cannot erase. The friendships formed in classrooms, the experiences shared on campus, the lessons learned from teachers and the memories created along the way become part of who we are.

Whether we graduated recently or decades ago, attended the same school or came from different generations, being alumni means sharing something that extends beyond an academic qualification. It means belonging to a community shaped by common experiences, shared values and a journey that helped prepare us for the world.

Over time, our paths may take us in different directions. Some of us build businesses, others serve in institutions, pursue careers abroad, raise families or contribute to different sectors of society. Yet the connection remains.

And perhaps one of the greatest things we can do with that connection is use it to make a difference beyond ourselves.
*The Power of Giving Back Together*
Alumni communities have a remarkable capacity to bring people together around shared objectives. Through reunions, professional networks, associations, mentorship initiatives and community projects, former classmates and graduates can mobilise knowledge, influence and resources to support causes that matter.

This spirit of collective giving is not foreign to Cameroon. Across our communities, people have long understood the value of pooling resources to help one another. Alumni associations are another expression of this solidarity: individuals who may have different circumstances and achievements coming together because they share a common history.

But what if we extended this tradition beyond our former institutions and personal networks?

What if the same spirit that brings us together to celebrate our achievements could also help address some of the most pressing needs affecting our society?

Our shared journey can become the starting point of a much greater collective impact.
*A Cause Worth Bringing Our Communities Together For*
Every mother deserves access to essential healthcare during pregnancy and childbirth. Every newborn deserves the opportunity to begin life with the care and attention needed for a healthy start.

Yet across Cameroon, vulnerable pregnant women continue to encounter financial and practical barriers that make accessing essential maternal healthcare difficult.

For some, the cost of transportation to a health facility is a barrier. Others may require assistance accessing referral hospitals or meeting healthcare costs that their families cannot afford.

These challenges do not concern only the women directly affected. They concern families, communities and the future of the generations that follow us.

Maternal and newborn health is therefore a cause that deserves more than isolated acts of generosity. It deserves a collective commitment from people and institutions capable of bringing resources together to make essential care more accessible.

As alumni, we have an opportunity to make that commitment together.
*We have benefited from opportunities that helped shape our lives. We can now help create better beginnings for the next generation.*
*JoyFund: Turning Alumni Solidarity into Real Support*
JoyFund was created around an idea that is already familiar to Cameroonians: when people pool their resources, they can accomplish together what would be difficult to achieve individually.

Cameroonians have traditionally supported one another through community pooling groups, alumni giving, family networks and contributions around important life events. JoyFund brings this spirit of local philanthropy into an organised, digital maternal and newborn health financing platform.

Through JoyFund, alumni associations, former classmates and individual graduates can contribute to a shared fund dedicated to helping vulnerable pregnant women overcome verified financial and last-mile barriers to essential maternal and newborn healthcare.

Your alumni association could organise a collective contribution. Your graduating class could establish a giving initiative. Your professional network could rally its members around a common cause. Or you could simply contribute individually and encourage others who share your history to do the same.

Every contribution joins those of other givers, helping mobilise resources for women who might otherwise struggle to access essential care.

This is not about how much one graduate can give. It is about what an entire generation, institution or network can accomplish when its members decide to act together.
*Our Legacy Should Extend Beyond Our Achievements*
Graduation marks the completion of one chapter, but the opportunities we create for others can become part of a much longer story.

Imagine alumni associations across Cameroon, from secondary schools and universities to professional institutions, making maternal and newborn health a shared giving priority. Imagine former classmates reconnecting around a cause that brings their collective values to life. Imagine different generations of graduates working together to help ensure that vulnerable mothers and newborns are not left without essential care because of financial barriers.

The impact of such a commitment would extend far beyond the contributions themselves. It would demonstrate the enduring power of community, the value of collective responsibility and the ability of people with a shared history to shape a better future together.

JoyFund provides a way to turn that possibility into action.

Through social-worker screening, verification of healthcare needs with participating facilities, direct payments to providers where applicable and digital documentation of contributions and supported care, JoyFund works to connect collective generosity with real healthcare needs.

You do not need to organise a large association or wait for an alumni reunion to participate. You can start with your former classmates, invite your alumni network or contribute individually today.
*Your education helped shape your future. Your collective generosity can help shape someone else's.*
Join other alumni in supporting vulnerable mothers and newborns across Cameroon. Bring your former classmates together, mobilise your association and make your shared history a source of meaningful impact.

Because the greatest legacy of a community is not only what its members achieve individually, but also what they make possible together.
Our Shared Journey. A Legacy That Gives Back.
Unite your alumni community around a cause that gives future generations a healthier beginning.
**Give together. Make your legacy count.**
`,
    "The Journey Doesn't End at Graduation. Neither Should Our Impact.",
  ),
  christian: story(
    `
Faith Is More Than What We Believe. It Is What We Do.
Faith shapes the way we see the world and our responsibility towards one another. It teaches us to look beyond ourselves, recognise the struggles of others and respond with compassion, kindness and generosity.

Across Christian communities in Cameroon, these values are lived out every day. Through church ministries, fellowship groups, charitable initiatives, community outreach and individual acts of kindness, believers continue to demonstrate that caring for others is an essential expression of their faith.

We give because we recognise the dignity of every human being. We serve because we understand that the wellbeing of others matters. And we stand with those experiencing hardship because compassion should never be limited to the people we know or the communities closest to us.

But there are still people whose needs remain beyond the reach of the help they receive.

What if we could bring our faith communities together to reach even more of them?
*An Opportunity to Care for Mothers and Newborns*
Pregnancy and childbirth should be surrounded by care, dignity and hope. Every mother should have the opportunity to receive essential healthcare, and every newborn deserves a healthy beginning.

Yet for many vulnerable women in Cameroon, financial and practical barriers make accessing maternal healthcare difficult. A woman may struggle to afford transportation to a health facility, reach a referral hospital or meet healthcare costs that her family cannot manage.

Behind these challenges are mothers, families and newborns whose wellbeing can be affected by circumstances beyond their control.

As Christians, we understand the importance of caring for the vulnerable, standing alongside those in difficult circumstances and extending kindness beyond our immediate circles.

The opportunity to support maternal and newborn health speaks directly to these values. It is an opportunity to help protect the dignity of mothers, support families during a particularly important period of life and contribute to healthier beginnings for children.
*When the Church Comes Together, Compassion Can Reach Further*
Christian communities have always understood the power of coming together. Through congregational giving, offerings, charitable initiatives, fellowship networks and collective support, churches have created ways for people to respond to the needs of others.

But the impact of this generosity does not have to stop at the boundaries of a congregation or denomination.

Imagine churches across Cameroon, Christian associations, youth fellowships, women's ministries, men's groups and individual believers joining hands around one shared cause: helping vulnerable mothers and newborns access essential healthcare.

Imagine a congregation deciding that, beyond its usual charitable activities, it will contribute to a collective effort that reaches women it may never meet. Imagine Christian networks mobilising their members, not because they belong to the same church, but because they share the same commitment to compassion and the dignity of human life.

This is the power of collective Christian giving: people united by faith can extend their care far beyond their immediate communities.

And every contribution, regardless of its size, can become part of that shared expression of love.
*JoyFund: Giving That Turns Compassion into Action*
JoyFund offers Christian communities a practical way to translate their commitment to serving others into organised support for maternal and newborn health.

It is a community-powered financing platform that mobilises local philanthropy to help vulnerable pregnant women overcome verified financial and last-mile barriers to essential healthcare in Cameroon, from pregnancy through childbirth and the first 42 days after birth.

Through JoyFund, churches, congregations, Christian associations, fellowships and individual believers can contribute to a shared fund dedicated to supporting women who might otherwise struggle to access essential care.

Your church can organise a collective contribution. Your fellowship can mobilise its members around a shared giving initiative. Your Christian association can invite its network to participate. Or you can make an individual contribution and encourage other believers to join you.

What matters is not the size of one congregation or the amount one person can give. It is the willingness of people to come together and make their generosity count.

By pooling resources, Christian communities can help create a more organised and dependable source of support for women facing financial barriers to maternal healthcare.
*A Ministry of Compassion That Reaches Beyond Our Walls*
The opportunity before us is bigger than a single donation or fundraising activity. It is an opportunity to extend the spirit of Christian service into a collective effort that can make a lasting difference in people's lives.

Through JoyFund, eligible women are screened by social workers, their healthcare needs are verified through participating health facilities, and supported healthcare costs are paid directly to providers where applicable. Contributions and supported care are digitally documented to strengthen accountability.

This approach helps connect the generosity of givers with actual healthcare needs, while ensuring that support is directed towards eligible women facing identified barriers.

For Christian communities, this means having a practical avenue through which their commitment to compassion can contribute to a clearly defined social cause.

It also creates an opportunity for churches to involve their members in meaningful community action, encourage a culture of generosity among younger generations and demonstrate that the values taught within their congregations can extend into the wider society.
*Our faith calls us to love our neighbours. Our generosity gives that love an opportunity to reach them.*
*Together, Let Us Make Compassion Reach Further*
No single church, congregation or individual has to carry this responsibility alone.

When Christian communities unite, their combined generosity can help reach mothers and newborns who need support, regardless of their denomination, background or circumstances.

A contribution from one congregation, another from a fellowship, and many more from individual believers can become part of a shared effort to make essential maternal and newborn healthcare more accessible across Cameroon.

You do not need to wait for a special occasion or a major church-wide fundraising event to participate. You can start with your own contribution, invite your church leadership to consider supporting the initiative or encourage your fellowship and Christian network to give together.

Let us make our generosity an expression of the compassion we profess. Let us extend our care beyond our church buildings and familiar circles. And let us stand together for mothers and newborns whose need for essential healthcare deserves our attention.
*Faith that inspires compassion can also inspire action.*
Join the Christian community in supporting vulnerable mothers and newborns across Cameroon. Give individually, mobilise your congregation and invite fellow believers to become part of this collective effort.
*Let Faith Inspire Generosity. Let Generosity Transform Lives.*
Unite your Christian community around a cause that protects mothers, supports newborns and strengthens families.
**Give with compassion. Stand with mothers.**
`,
    "Let Your Faith Be Seen Through the Lives You Touch.",
  ),
};
