import { buildServices, seedTwoTenants } from './harness';

describe('tenant isolation — catalog & attendance', () => {
  it('a service called with tenant A never returns tenant B rows', async () => {
    const { catalog, attendance, tenancy, db } = buildServices();
    const t = await seedTwoTenants(db);
    const teacherA = { userId: t.A.teacherId, tenantId: t.A.tenantId, role: 'OWNER' as const };

    const courses = await catalog.listCourses(teacherA);
    expect(courses.map((c) => c.title)).toEqual(['Course A']);
    await expect(catalog.getCourse(teacherA, t.B.courseId)).rejects.toMatchObject({ status: 404 });
    await expect(catalog.createChapter(t.A.tenantId, t.B.courseId, { title: 'hack' })).rejects.toMatchObject({ status: 404 });
    await expect(catalog.createLesson(t.A.tenantId, t.B.chapterId, { title: 'hack', type: 'VIDEO', durationSec: null, maxViews: 3 })).rejects.toMatchObject({ status: 404 });
    await expect(catalog.publishCourse(t.A.tenantId, t.B.courseId)).rejects.toMatchObject({ status: 404 });

    expect((await tenancy.listStudents(t.A.tenantId)).map((s) => s.userId)).toEqual([t.A.studentId]);
    // Same student code exists in both tenants; scan resolves within the caller's tenant only.
    const center = await db.center.create({ data: { tenantId: t.A.tenantId, name: 'المعادي', address: '', isOnline: false } });
    const group = await db.group.create({ data: { tenantId: t.A.tenantId, centerId: center.id, name: 'G', grade: '3 ث', days: [6], startTime: '16:00' } });
    await attendance.addToGroup(t.A.tenantId, group.id as string, t.A.studentId);
    await expect(attendance.scan(t.B.tenantId, { groupId: group.id as string, studentCode: 'H-1001' })).rejects.toMatchObject({ status: 404 });
    expect(await attendance.scan(t.A.tenantId, { groupId: group.id as string, studentCode: 'h-1001' })).toEqual({ studentName: 'Student A', present: true });
    expect(await attendance.listCenters(t.B.tenantId)).toEqual([]);
  });

  it('students only see enrolled, published courses', async () => {
    const { catalog, db } = buildServices();
    const t = await seedTwoTenants(db);
    await db.course.create({
      data: { tenantId: t.A.tenantId, title: 'Draft', grade: '3 ث', description: '', pricePiastres: 1, billing: 'MONTHLY', state: 'DRAFT', coverSymbol: 'K', coverColor: '#000', rating: null },
    });
    const student = { userId: t.A.studentId, tenantId: t.A.tenantId, role: 'STUDENT' as const };
    expect((await catalog.listCourses(student)).map((c) => c.title)).toEqual(['Course A']);
  });
});
