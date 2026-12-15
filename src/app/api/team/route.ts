import { NextRequest, NextResponse } from 'next/server';
import { getTeamProfiles, saveTeamProfiles, DEFAULT_TEAM_MEMBERS, TeamMemberProfile } from '@/lib/teamStorage';

export async function GET() {
  try {
    const store = await getTeamProfiles();
    return NextResponse.json({
      success: true,
      members: store.members,
      updatedAt: store.updatedAt,
    });
  } catch (err: any) {
    return NextResponse.json(
      { success: false, error: err?.message || 'Failed to load team profiles', members: DEFAULT_TEAM_MEMBERS },
      { status: 500 }
    );
  }
}

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const { members, adminCode } = body || {};

    if (String(adminCode || '').trim() !== '8825') {
      return NextResponse.json({ success: false, error: 'Unauthorized: invalid admin code' }, { status: 403 });
    }

    if (!Array.isArray(members) || members.length === 0) {
      return NextResponse.json({ success: false, error: 'At least one team member profile is required.' }, { status: 400 });
    }

    for (const m of members as TeamMemberProfile[]) {
      if (!m?.name?.trim() || !m?.designation?.trim()) {
        return NextResponse.json(
          { success: false, error: 'Each team member must include both name and designation.' },
          { status: 400 }
        );
      }
    }

    const result = await saveTeamProfiles(members);
    if (!result.saved) {
      return NextResponse.json(
        { success: false, error: 'Unable to persist team updates to storage. Please check storage configuration.' },
        { status: 500 }
      );
    }

    return NextResponse.json({
      success: true,
      members: result.store.members,
      updatedAt: result.store.updatedAt,
      persistedCloud: result.persistedCloud,
    });
  } catch (err: any) {
    return NextResponse.json(
      { success: false, error: err?.message || 'Failed to save team profiles' },
      { status: 500 }
    );
  }
}
