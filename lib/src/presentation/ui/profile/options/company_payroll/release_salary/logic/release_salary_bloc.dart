import 'dart:io';
import 'package:common_extensions/common_extensions.dart';
import 'package:dio/dio.dart';
import 'package:flutter_bloc/flutter_bloc.dart';
import 'package:open_file/open_file.dart';
import 'package:path_provider/path_provider.dart';
import 'package:security_saas/src/core/core.dart';
import 'package:security_saas/src/data/data.dart';
import 'package:security_saas/src/data/repository/guard_repository.dart';
import 'package:security_saas/src/data/repository/site_supervisor_repository.dart';
import 'package:security_saas/src/data/services/network/response/site_supervisor_response.dart';
import 'package:security_saas/src/presentation/ui/profile/options/company_payroll/release_salary/logic/release_salary_event.dart';
import 'package:security_saas/src/presentation/ui/profile/options/company_payroll/release_salary/logic/release_salary_state.dart';
import 'package:security_saas/src/presentation/ui/profile/options/company_payroll/release_salary/widgets/widgets.dart';
import 'package:security_saas/src/utils/enum.dart';

base class ReleaseSalaryBloc extends BaseBloc<ReleaseSalaryEvent, ReleaseSalaryState> {
  ReleaseSalaryBloc({
    required UserRepository userRepository,
    required GuardRepository guardRepository,
    required SiteSupervisorRepository siteSupervisorRepository,
    required LocalStorageService localStorageService,
    required AppEnvironment appEnvironment,
    this.args,
  }) : _userRepository = userRepository,
       _localStorageService = localStorageService,
       _appEnvironment = appEnvironment,
       _guardRepository = guardRepository,
       _siteSupervisorRepository = siteSupervisorRepository,
       super(ReleaseSalaryState(args: args)) {
    on<GetMonthlyPayrollEvent>(getMonthlyPayroll);
    on<MonthEvent>(monthOnChanges);
    on<YearEvent>(yearOnChanges);
    on<MonthYearEvent>(monthYearSelected);
    on<DownloadPaySlipEvent>(transactionInvoice);
    on<GetOneGuardEvent>(getGuardOne);
  }

  final UserRepository _userRepository;
  final GuardRepository _guardRepository;
  final SiteSupervisorRepository _siteSupervisorRepository;
  final ReleaseSalaryArgs? args;
  late final Dio _dio = Dio();
  final LocalStorageService _localStorageService;
  final AppEnvironment _appEnvironment;

  Future<void> getMonthlyPayroll(GetMonthlyPayrollEvent event, Emitter<ReleaseSalaryState> emit) async {
    emit(state.copyWith(isLoading: true));
    try {
      final result = await processRequest(
        () => _userRepository.monthlyPayrollSummary(guardId: args?.guardId, year: event.year, month: event.month),
      );
      if (result != null) {
        emit(state.copyWith(monthlyPayrollSummaryData: result, isLoading: false));
      }
    } catch (error, stackTrace) {
      handleError(error, stackTrace);
      emit(state.copyWith(isLoading: false));
    }
  }

  Future<void> getGuardOne(GetOneGuardEvent event, Emitter<ReleaseSalaryState> emit) async {
    emit(state.copyWith(isLoading: true));
    try {
      if (args?.assigneeUserType == UserType.siteSupervisor.value) {
        final details = await processRequest(
          () => _siteSupervisorRepository.fetchDetails(args?.guardId ?? ''),
        );
        emit(
          state.copyWith(
            guardResponseData: details == null ? state.guardResponseData : _profileFromSiteSupervisor(details),
            isLoading: false,
          ),
        );
        return;
      }
      final result = await processRequest(
        () => _guardRepository.getGuardOne(guardId: args?.guardId ?? '', isPermission: true),
      );
      if (result != null) {
        emit(state.copyWith(guardResponseData: result, isLoading: false));
      }
    } catch (error, stackTrace) {
      handleError(error, stackTrace);
      emit(state.copyWith(isLoading: false));
    }
  }

  void monthOnChanges(MonthEvent event, Emitter<ReleaseSalaryState> emit) {
    emit(state.copyWith(monthValue: event.value));
  }

  void yearOnChanges(YearEvent event, Emitter<ReleaseSalaryState> emit) {
    emit(state.copyWith(yearValue: event.value));
  }

  void monthYearSelected(MonthYearEvent event, Emitter<ReleaseSalaryState> emit) {
    final month = Month.values.firstWhereOrNull((element) => element.value == DateTime.now().month - 1)?.label;
    emit(state.copyWith(yearValue: DateTime.now().year.toString(), monthValue: month));
  }

  Future<void> transactionInvoice(DownloadPaySlipEvent event, Emitter<ReleaseSalaryState> emit) async {
    emit(state.copyWith(isDownloading: true));
    try {
      String? token = _localStorageService.sessionToken;
      final month =
          Month.values
              .firstWhereOrNull((element) => element.label.toLowerCase() == state.monthValue?.toLowerCase())
              ?.value;
      final url = '${_appEnvironment.apiBaseUrl}/payroll/download-salary-slip';

      final response = await _dio.get<List<int>>(
        url,
        options: Options(
          headers: {'Authorization': 'Bearer $token', 'env': 'test', 'Content-Type': 'application/json'},
          responseType: ResponseType.bytes,
        ),
        queryParameters: {
          'guardId': state.monthlyPayrollSummaryData?.guard?.id,
          'month': month,
          'year': state.yearValue.toInt(),
        },
      );
      var directory =
          Platform.isAndroid
              ? Directory('/storage/emulated/0/Download/Security-Saas')
              : await getApplicationDocumentsDirectory();

      if (!await directory.exists()) {
        await directory.create(recursive: true);
      }

      final filePath = '${directory.path}/transaction_invoice_${DateTime.now().millisecondsSinceEpoch}.pdf';
      final file = File(filePath);

      await file.writeAsBytes(response.data as List<int>, flush: true);
      emit(state.copyWith(isDownloading: response.statusCode == 200 ? false : true));
      event.onTapSuccess.call();
      await OpenFile.open(filePath);
    } catch (e) {
      event.onTapFailed.call();
      emit(state.copyWith(isDownloading: false));
      rethrow;
    }
  }
}

GuardResponseData _profileFromSiteSupervisor(SiteSupervisorDetails details) {
  return GuardResponseData(
    id: details.id,
    name: details.name,
    email: details.email,
    mobile: details.mobile,
    profileImage: details.profileImage,
    isActive: details.isActive,
    createdAt: DateTime.tryParse(details.createdAt ?? ''),
    leavePolicyId: details.leavePolicyId,
    nationalityDisplay: details.nationalityDisplay,
    guard: Guard(
      gender: details.gender,
      dateOfBirth: DateTime.tryParse(details.dateOfBirth ?? ''),
      height: details.height,
      weight: details.weight,
      joinDate: DateTime.tryParse(details.joinDate ?? ''),
      notes: details.notes,
      guardNumber: details.supervisorNumber,
      passportNumber: details.passportNumber,
      passportExpiryDate: details.passportExpiryDate,
      drivingLicence: details.drivingLicence,
      drivingLicenceExpiryDate: details.drivingLicenceExpiryDate,
      qualification: details.qualification,
      experience: num.tryParse(details.experience ?? '')?.toInt(),
      nationality: details.nationality,
      nationalityDisplay: details.nationalityDisplay,
      civilId: details.civilId,
      civilIdExpiryDate: details.civilIdExpiryDate,
      weekOffDays: details.weekOffDays,
      leavePolicyId: details.leavePolicyId,
    ),
  );
}
