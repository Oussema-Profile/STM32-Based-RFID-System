
import check_overdue
import check_maintenance

if __name__ == "__main__":
    print("\n========== OVERDUE CHECK ==========")
    check_overdue.check_overdue()

    print("\n======= MAINTENANCE CHECK =======")
    check_maintenance.check_maintenance()

    print("\n========== CHECKS COMPLETE ==========")
