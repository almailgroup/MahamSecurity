import 'package:security_saas/src/core/base/loading_handler.dart';
import 'package:security_saas/src/core/core.dart';
import 'package:security_saas/src/data/data.dart';
import 'package:security_saas/src/data/services/network/request/payroll_request.dart';
import 'package:security_saas/src/data/services/network/response/bank_bonus_overtime.dart';
import 'package:security_saas/src/presentation/ui/profile/options/company_payroll/manage_payslips/options/bank_bonus_overtime/logic/bank_bonus_overtime_state.dart';
import 'package:security_saas/src/presentation/ui/profile/options/company_payroll/manage_payslips/options/bank_bonus_overtime/widgets/widgets.dart';

base class BankBonusOvertimeListBloc extends PaginationListBloc<BankBonusOvertimeResponse> {
  BankBonusOvertimeListBloc(
    BankBonusOvertimeListState bankBonusOvertimeListState, {
    this.args,
    required this.userRepository,
    required this.loadingHandler,
  }) : super(const BankBonusOvertimeListState());

  final UserRepository userRepository;
  final LoadingHandler loadingHandler;
  final BankBonusOvertimeArgs? args;

  String searchQuery = '';

  void applySearch(String query) {
    final next = query.trim();
    if (next == searchQuery) return;
    searchQuery = next;
    add(const RefreshPaginationList());
  }

  Future<bool> saveBankDetails(List<BankGuardUpdate> guards) async {
    final result = await processRequest(
      () => userRepository.updateMultipleBankDetails(
        month: args?.month ?? DateTime.now().month,
        year: args?.year ?? DateTime.now().year,
        guards: guards,
      ),
      loadingHandler: loadingHandler.handleLoading,
    );
    if (result == true) {
      add(const RefreshPaginationList());
    }
    return result == true;
  }

  Future<bool> saveBonus(List<BonusGuardUpdate> guards) async {
    final result = await processRequest(
      () => userRepository.updateBonusOvertime(
        month: args?.month ?? DateTime.now().month,
        year: args?.year ?? DateTime.now().year,
        guards: guards,
      ),
      loadingHandler: loadingHandler.handleLoading,
    );
    if (result == true) {
      add(const RefreshPaginationList());
    }
    return result == true;
  }

  @override
  Future<List<BankBonusOvertimeResponse>> fetchListData(int page) async {
    return await userRepository.bonusAndOvertime(
      limit: pageSize,
      page: page,
      month: args?.month ?? DateTime.now().month,
      year: args?.year ?? DateTime.now().year,
      search: searchQuery.isEmpty ? null : searchQuery,
      assigneeUserType: args?.assigneeUserType,
    );
  }
}
