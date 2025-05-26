import 'package:common_extensions/common_extensions.dart';
import 'package:flutter_bloc/flutter_bloc.dart';
import 'package:security_saas/src/core/base/base_bloc.dart';
import 'package:security_saas/src/data/repository/company_repository.dart';

import '../create_shifting_screen.dart';
import 'create_shifting_event.dart';
import 'create_shifting_state.dart';

base class CreateShiftingBloc extends BaseBloc<CreateShiftingEvent, CreateShiftingState> {
  CreateShiftingBloc({required this.args, required this.companyRepository})
    : super(
        CreateShiftingState(
          selectShiftingType: args?.selectShiftingType,
          fromTime: args?.fromTime,
          toTime: args?.toTime,
          createShiftingType:
              CreateShiftingType.values.firstWhereOrNull(
                (element) => element.name.contains(args?.createShiftingType ?? ''),
              ) ??
              CreateShiftingType.create,
        ),
      ) {
    on<SetCreateShiftingList>(_createShiftingList);
    on<ChangeDropdownValue>(_onChangeDropdownValue);
    on<ChangeTime>(_onChangeTime);
    on<GetSitesList>(_getSitesList);
  }

  final CreateShiftingArgs? args;
  final CompanyRepository companyRepository;

  // final LoadingHandler _loadingHandler;

  Future<void> _getSitesList(GetSitesList event, Emitter<CreateShiftingState> emit) async {
    final result = await processRequest(
      () => companyRepository.getSiteList(limit: 0, page: 0),
      // loadingHandler: (value) => _loadingHandler,
    );
    if (result != null) {
      emit(state.copyWith(sitesList: result.map((e) => e.name!).toList()));
    }
  }

  void _createShiftingList(SetCreateShiftingList event, Emitter<CreateShiftingState> emit) {
    final shiftingTypeList = ShiftingTypeEnum.values.map((e) => e.title).toList();
    emit(state.copyWith(shiftingTypeList: shiftingTypeList));
  }

  void _onChangeDropdownValue(ChangeDropdownValue event, Emitter<CreateShiftingState> emit) {
    if (event.shiftingDropdownType == ShiftingDropdownType.site) {
      emit(state.copyWith(selectSite: event.type));
    } else {
      emit(state.copyWith(selectShiftingType: event.type));
    }
  }

  void _onChangeTime(ChangeTime event, Emitter<CreateShiftingState> emit) {
    if (event.type == TimeType.to) {
      emit(state.copyWith(toTime: event.value));
    } else {
      emit(state.copyWith(fromTime: event.value));
    }
  }
}
