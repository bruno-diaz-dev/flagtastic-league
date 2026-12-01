"""Persistence operations for league teams."""

from database import get_connection
from services.roster_policy import ROSTER_CLOSES_AT, roster_is_closed
from services.team_matching import normalize_team_identity

def create_team(team, representative_user_id=None):
    """Create a normalized pending team and return its public fields."""
    connection = get_connection()

    name = team.name.strip()
    branch = team.branch.strip().lower()
    category = team.category.strip().lower()

    try:
        cursor = connection.execute(
            """
            INSERT INTO teams (
                name,
                branch,
                category,
                status,
                head_coach,
                coach,
                manager
            )
            VALUES (%s, %s, %s, %s, %s, %s, %s)
            RETURNING id
            """,
            (
                name,
                branch,
                category,
                "pending",
                team.head_coach,
                team.coach,
                team.manager
            )
        )

        team_id = cursor.fetchone()["id"]

        # A representative automatically manages a team they create.
        if representative_user_id is not None:
            connection.execute(
                """
                INSERT INTO team_representatives (user_id, team_id)
                SELECT id, %s FROM users WHERE id = %s
                """,
                (team_id, representative_user_id)
            )

        connection.commit()

        return {
            "id": team_id,
            "name": name,
            "branch": branch,
            "category": category,
            "status": "pending",
            "head_coach": team.head_coach,
            "coach": team.coach,
            "manager": team.manager,
            "logo_url": None
        }

    except Exception:
        connection.rollback()
        raise

    finally:
        connection.close()

def get_all_teams():
    """Return teams grouped by branch, category, and alphabetical name."""
    connection = get_connection()

    rows = connection.execute(
        """
        SELECT id, name, branch, category, status,
               head_coach, coach, manager,
               logo_version IS NOT NULL AS has_logo,
               logo_version
        FROM teams
        WHERE NOT is_guest
        ORDER BY
            CASE branch
                WHEN 'varonil' THEN 1
                WHEN 'femenil' THEN 2
                WHEN 'mixto' THEN 3
                ELSE 4
            END,
            CASE category
                WHEN 'u6' THEN 1
                WHEN 'u8' THEN 2
                WHEN 'u10' THEN 3
                WHEN 'u12' THEN 4
                WHEN 'u14' THEN 5
                WHEN 'u16' THEN 6
                WHEN 'u18' THEN 7
                WHEN 'libre' THEN 8
                ELSE 9
            END,
            LOWER(name),
            id
        """
    ).fetchall()

    connection.close()

    return [_public_team(row) for row in rows]


def get_team_duplicate_candidates():
    """Review normalized names across every category and branch."""
    connection = get_connection()
    rows = connection.execute(
        """
        SELECT id, name, branch, category, status,
               head_coach, coach, manager,
               logo_version IS NOT NULL AS has_logo,
               logo_version
        FROM teams
        WHERE NOT is_guest
        ORDER BY category, LOWER(name), branch, id
        """
    ).fetchall()
    connection.close()

    groups = {}
    for row in rows:
        team = _public_team(row)
        identity = normalize_team_identity(team["name"])
        if identity:
            groups.setdefault((team["category"], identity), []).append(team)

    candidates = []
    for (category, identity), teams in groups.items():
        if len(teams) < 2:
            continue
        candidates.append({
            "category": category,
            "normalized_name": identity,
            "teams": teams,
        })
    return candidates

def get_team_by_id(team_id):
    """Return a team by identifier, or None when it does not exist."""
    connection = get_connection()

    row = connection.execute(
        """
        SELECT id, name, branch, category, status,
               head_coach, coach, manager,
               logo_version IS NOT NULL AS has_logo,
               logo_version
        FROM teams
        WHERE id = %s
        """,
        (team_id,)
    ).fetchone()

    connection.close()

    if row is None:
        return None

    return _public_team(row)


def get_team_roster_detail(team_id, user_id=None, is_admin=False):
    """Load roster metadata and team-scoped permission on one connection."""
    connection = get_connection()
    team_row = connection.execute(
        """
        SELECT id, name, branch, category, status,
               head_coach, coach, manager,
               logo_version IS NOT NULL AS has_logo,
               logo_version
        FROM teams
        WHERE id = %s
        """,
        (team_id,)
    ).fetchone()
    if team_row is None:
        connection.close()
        return None

    players = connection.execute(
        """
        SELECT players.id, players.name, players.aka, players.age,
               CASE WHEN players.profile_photo_path IS NULL THEN NULL
                    ELSE '/media/profiles/' || players.profile_photo_path
               END AS profile_photo_url,
               team_players.jersey_number
        FROM team_players
        JOIN players ON players.id = team_players.player_id
        WHERE team_players.team_id = %s AND team_players.active
        ORDER BY team_players.jersey_number, LOWER(players.name)
        """,
        (team_id,)
    ).fetchall()
    represents_team = False
    if user_id is not None and not is_admin:
        represents_team = connection.execute(
            """
            SELECT 1 FROM team_representatives
            WHERE user_id = %s AND team_id = %s
            """,
            (user_id, team_id)
        ).fetchone() is not None
    connection.close()

    closed = roster_is_closed()
    # Ages are private: only league administrators and the team's own
    # representatives see them. Visitors and other teams never receive them.
    show_ages = is_admin or represents_team
    return {
        **_public_team(team_row),
        "can_manage": is_admin or (represents_team and not closed),
        "roster_closed": closed,
        "roster_closes_at": ROSTER_CLOSES_AT.isoformat(),
        "players": [
            dict(player) if show_ages else {key: value for key, value in dict(player).items() if key != "age"}
            for player in players
        ]
    }


def _public_team(row):
    """Expose a content-versioned logo URL without returning image bytes."""
    team = dict(row)
    has_logo = team.pop("has_logo", False)
    logo_version = team.pop("logo_version", None)
    team["logo_url"] = (
        f"/api/teams/{team['id']}/logo?v={logo_version}&size=256"
        if has_logo else None
    )
    return team


def update_team_logo(team_id, content, media_type):
    """Persist a validated logo directly with its team."""
    connection = get_connection()
    try:
        row = connection.execute(
            """
            UPDATE teams SET logo_data = %s, logo_type = %s
            WHERE id = %s RETURNING id
            """,
            (content, media_type, team_id)
        ).fetchone()
        connection.commit()
        return row is not None
    except Exception:
        connection.rollback()
        raise
    finally:
        connection.close()


def update_team_staff(team_id, staff):
    """Replace the roster staff fields while preserving team identity."""
    connection = get_connection()
    try:
        row = connection.execute(
            """
            UPDATE teams
            SET head_coach = %s, coach = %s, manager = %s
            WHERE id = %s
            RETURNING id, name, branch, category, status,
                      head_coach, coach, manager,
                      logo_version IS NOT NULL AS has_logo,
                      logo_version
            """,
            (staff.head_coach, staff.coach, staff.manager, team_id)
        ).fetchone()
        connection.commit()
        return _public_team(row) if row is not None else None
    except Exception:
        connection.rollback()
        raise
    finally:
        connection.close()


def update_team_status(team_id, status):
    """Persist a league administrator's team lifecycle decision."""
    connection = get_connection()
    try:
        row = connection.execute(
            """
            UPDATE teams SET status = %s
            WHERE id = %s
            RETURNING id, name, branch, category, status,
                      head_coach, coach, manager,
                      logo_version IS NOT NULL AS has_logo,
                      logo_version
            """,
            (status, team_id)
        ).fetchone()
        connection.commit()
        return _public_team(row) if row is not None else None
    except Exception:
        connection.rollback()
        raise
    finally:
        connection.close()


def update_team_name(team_id, name):
    """Correct a team's public name without changing its division."""
    connection = get_connection()
    try:
        row = connection.execute(
            """
            UPDATE teams SET name = %s
            WHERE id = %s
            RETURNING id, name, branch, category, status,
                      head_coach, coach, manager,
                      logo_version IS NOT NULL AS has_logo,
                      logo_version
            """,
            (name, team_id)
        ).fetchone()
        connection.commit()
        return _public_team(row) if row is not None else None
    except Exception:
        connection.rollback()
        raise
    finally:
        connection.close()


def get_team_logo(team_id):
    """Return stored logo bytes and media type without exposing other fields."""
    connection = get_connection()
    row = connection.execute(
        "SELECT logo_data, logo_type FROM teams WHERE id = %s",
        (team_id,)
    ).fetchone()
    connection.close()
    if row is None or row["logo_data"] is None:
        return None
    return dict(row)


def delete_team(team_id):
    """Delete one team and cascade its memberships, games, and statistics."""
    connection = get_connection()
    try:
        deleted = connection.execute(
            "DELETE FROM teams WHERE id = %s RETURNING id",
            (team_id,)
        ).fetchone()
        connection.commit()
        return deleted is not None
    except Exception:
        connection.rollback()
        raise
    finally:
        connection.close()


def get_represented_team_ids(user_id):
    """Return the teams explicitly managed by one representative account."""
    connection = get_connection()
    rows = connection.execute(
        "SELECT team_id FROM team_representatives WHERE user_id = %s",
        (user_id,)
    ).fetchall()
    connection.close()
    return [row["team_id"] for row in rows]


def get_team_representative_assignments():
    """Return current team ownership for the league administration UI."""
    connection = get_connection()
    rows = connection.execute(
        """
        SELECT team_representatives.team_id, users.id AS user_id,
               users.name, players.aka
        FROM team_representatives
        JOIN users ON users.id = team_representatives.user_id
        LEFT JOIN players ON players.id = users.player_id
        ORDER BY team_representatives.team_id,
                 COALESCE(NULLIF(players.aka, ''), users.name)
        """
    ).fetchall()
    connection.close()
    return [
        {
            "team_id": row["team_id"],
            "user_id": row["user_id"],
            "display_name": row["aka"] or row["name"]
        }
        for row in rows
    ]


def assign_team_representative(team_id, user_id):
    """Assign a current or legacy representative account to a team."""
    connection = get_connection()
    try:
        row = connection.execute(
            """
            INSERT INTO team_representatives (user_id, team_id)
            SELECT users.id, teams.id
            FROM users
            CROSS JOIN teams
            WHERE users.id = %s
              AND teams.id = %s
              AND (
                  users.role = 'team_representative'
                  OR EXISTS (
                      SELECT 1 FROM user_roles
                      WHERE user_roles.user_id = users.id
                        AND user_roles.role = 'team_representative'
                  )
              )
            ON CONFLICT (user_id, team_id) DO NOTHING
            RETURNING user_id, team_id
            """,
            (user_id, team_id)
        ).fetchone()
        already_assigned = connection.execute(
            """
            SELECT 1 FROM team_representatives
            WHERE user_id = %s AND team_id = %s
            """,
            (user_id, team_id)
        ).fetchone()
        connection.commit()
        return row is not None or already_assigned is not None
    except Exception:
        connection.rollback()
        raise
    finally:
        connection.close()


def remove_team_representative(team_id, user_id):
    """Remove one representative assignment without deleting either record."""
    connection = get_connection()
    try:
        deleted = connection.execute(
            """
            DELETE FROM team_representatives
            WHERE team_id = %s AND user_id = %s
            RETURNING id
            """,
            (team_id, user_id)
        ).fetchone()
        connection.commit()
        return deleted is not None
    except Exception:
        connection.rollback()
        raise
    finally:
        connection.close()
