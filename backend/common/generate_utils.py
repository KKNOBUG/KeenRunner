# -*- coding: utf-8 -*-
"""
@Author  : yangkai
@Email   : 807440781@qq.com
@Project : KeenRunner
@Module  : generate_utils.py
@DateTime: 2025/1/15 13:57
"""
import random
import string
import threading
import uuid
from datetime import datetime, timedelta, timezone
from typing import Optional, Literal, Union, List

from dateutil.relativedelta import relativedelta
from faker import Faker
from xpinyin import Pinyin


class GenerateUtils:
    """数据生成工具类(单例)，提供随机字符串、时间、姓名、地址等生成方法，供占位符与测试数据使用"""

    # 用于存储该类的唯一实例
    __private_instance = None
    __private_initialized = False
    __private_lock = threading.Lock()

    def __new__(cls, *args, **kwargs) -> object:
        """
        创建并返回类的唯一实例

        使用单例模式，在整个应用程序的生命周期内仅创建一个 GenerateUtils 实例
        在多线程环境下，通过 threading.Lock 确保线程安全

        :param args: 非必填项，位置参数
        :param kwargs: 非必填项，关键字参数
        :return: GenerateUtils 类的唯一实例
        """
        if not cls.__private_instance and not cls.__private_initialized:
            with cls.__private_lock:
                if not cls.__private_instance and not cls.__private_initialized:
                    cls.__private_instance = super().__new__(cls)
                    cls.__private_initialized = True

        return cls.__private_instance

    def __init__(self, *args, **kwargs):
        """
        初始化 Faker(中英文)、Pinyin 实例及日期时间格式映射表

        :param args: 非必填项，位置参数
        :param kwargs: 非必填项，关键字参数
        :return: 无返回值
        """
        super().__init__(*args, **kwargs)
        self.faker_cn = Faker(locale="zh_CN")
        self.faker_en = Faker(locale="en_US")
        self.pinyin = Pinyin()
        self.formats: dict = {
            11: "%Y",
            12: "%m",
            13: "%d",
            14: "%H",
            15: "%M",
            16: "%S",
            17: "%f",

            21: "%Y%m%d",
            22: "%Y-%m-%d",
            23: "%Y{0}%m{1}%d{2}".format("年", "月", "日"),
            24: "%Y/%m/%d",

            31: "%H%M%S",
            32: "%H:%M:%S",
            33: "%H{0}%M{1}%S{2}".format("时", "分", "秒"),

            41: "%Y%m%d%H%M%S",
            42: "%Y-%m-%d %H:%M:%S",
            43: "%Y/%m/%d %H:%M:%S",
            44: "%Y{0}%m{1}%d{2} %H{3}%M{4}%S{5}".format("年", "月", "日", "时", "分", "秒"),
            45: "%m-%d %H:%M:%S",

            51: "%Y%m%d%H%M%S%f",
            52: "%Y-%m-%d %H:%M:%S:%f",
            53: "%Y/%m/%d %H:%M:%S:%f",
            54: "%Y{0}%m{1}%d{2} %H{3}%M{4}%S{5}%f{6}".format("年", "月", "日", "时", "分", "秒", "毫秒"),
        }

    def generate_country(self):
        """生成随机国家名称"""
        return self.faker_cn.country()

    def generate_province(self):
        """生成随机省份名称"""
        return self.faker_cn.province()

    def generate_city(self):
        """生成随机城市名称"""
        return self.faker_cn.city()

    def generate_district(self):
        """生成随机区县名称"""
        return self.faker_cn.district()

    def generate_address(self):
        """生成随机地址"""
        return self.faker_cn.address()

    def generate_company(self):
        """生成随机公司名称"""
        return self.faker_cn.company()

    def generate_bank_account_number(self):
        """生成随机银行卡号"""
        return self.faker_cn.credit_card_number()

    def generate_email(self):
        """生成随机邮箱地址"""
        return self.faker_cn.email()

    def generate_job(self):
        """生成随机岗位名称"""
        return self.faker_cn.job()

    def generate_name(self):
        """生成随机人员姓名"""
        return self.faker_cn.name()

    def generate_phone(self):
        """生成随机手机号码"""
        return self.faker_cn.phone_number()

    @classmethod
    def generate_week_number(cls):
        """获取当前日期在ISO日历中的周数(1～53的整数)"""
        today = datetime.today()
        return today.isocalendar()[1]

    def generate_week_name(self):
        """获取当前日期所属星期名称 """
        return self.faker_cn.day_of_week()

    @classmethod
    def generate_day(cls):
        """获取当前日期在当年中的第几天(1～366的整数)"""
        return datetime.now().timetuple().tm_yday

    def generate_am_or_pm(self):
        """生成随机上午或下午"""
        return "上午" if self.faker_cn.am_pm() == "AM" else "下午"

    def generate_ident_card_number(self):
        """生成随机18～65岁对应的身份证号码"""
        return self.faker_cn.ssn(min_age=18, max_age=65)

    def generate_ident_card_number_condition(self, min_age: int = 18, max_age: int = 65):
        """
        生成随机身份证号码(可指定年龄范围)

        :param min_age: 必填项，最小年龄
        :param max_age: 必填项，最大年龄
        :return: 18 位身份证号码字符串
        """
        today = datetime.now().date()
        earliest_birthday = today - relativedelta(years=max_age + 1) + timedelta(days=1)
        latest_birthday = today - relativedelta(years=min_age)
        birthday = earliest_birthday + timedelta(days=random.randint(0, (latest_birthday - earliest_birthday).days))
        raw_number = self.faker_cn.ssn(min_age=min_age, max_age=max_age)
        # Faker 按 365 天换算年龄，保留地区与顺序码并重算生日、校验码，保证周岁不越界
        number_without_checksum = raw_number[:6] + birthday.strftime("%Y%m%d") + raw_number[14:17]
        checksum = str((1 - 2 * int(number_without_checksum, 13)) % 11).replace("10", "X")
        return number_without_checksum + checksum

    @classmethod
    def generate_ident_card_birthday(cls, ident_card_number: str = "310109196606041652"):
        """
        从身份证号码中解析出生日期段

        :param ident_card_number: 必填项，18 位身份证号码
        :return: 出生日期字符串，格式为: YYYYMMDD
        """
        return ident_card_number[6:-4]

    @classmethod
    def generate_ident_card_gender(cls, ident_card_number: str = "310109196606041652"):
        """
        从身份证号码中解析性别

        :param ident_card_number: 必填项，18 位身份证号码
        :return: 男 或 女
        """
        return "女" if int(ident_card_number[-2]) % 2 == 0 else "男"

    def generate_invoke(self, func_name: str = "profile", func_args: Optional[dict] = None, func_local: Literal["en", "cn"] = "cn"):
        """
        通过反射调用 Faker 实例上的指定方法生成数据

        :param func_name: 必填项，Faker的方法名，如ssn、profile
        :param func_args: 非必填项，传给Faker方法的关键字参数字典，默认None表示无额外参数
        :param func_local: 非必填项，语言环境，默认cn，可选cn、en
        :return: 对应 Faker 方法的返回值，类型随方法而定
        """
        return getattr(eval("self.faker_" + func_local), func_name)(**func_args or {})

    @classmethod
    def generate_random_int(cls, min_: int = 1, max_: int = 100) -> int:
        """
        生成指定范围内的随机整数

        :param min_: 必填项，随机数下限
        :param max_: 必填项，随机数上限
        :return: [min_, max_]范围内的随机整数
        """
        return random.randint(min_, max_)

    @classmethod
    def generate_random_float(cls, min_: float = 1, max_: float = 100, num_: int = 2) -> float:
        """
        生成指定范围内的随机小数

        :param min_: 必填项，随机数下限
        :param max_: 必填项，随机数上限
        :param num_: 必填项，保留小数位，默认2位
        :return: [min_, max_]范围内的随机整数
        """
        return round(random.uniform(min_, max_), num_)

    @staticmethod
    def generate_string(length: int = 10, digit: bool = False, char: bool = False, chinese: bool = False) -> str:
        """
        生成随机可指定长度及字符类型组合的字符串

        :param length: 必填项，目标字符串长度
        :param digit: 非必填项，是否包含数字，默认 False
        :param char: 非必填项，是否包含英文字母，默认 False
        :param chinese: 非必填项，是否包含中文汉字，默认 False
        :return: 根据规则拼接后的随机字符串；未指定类型时默认仅数字
        """
        try:
            length: int = int(length)
            number = "".join(random.sample(string.digits * length, length))
            english = "".join(random.sample(string.ascii_letters * length, length))
            word = str("".join([chr(random.randint(0x4e00, 0x9fbf)) for _ in range(length)]))
        except ValueError as ve:
            raise ValueError(f"随机生成字符串失败，处理长度参数[{length}]时发生意外错误：{ve}")

        # 1.随机一种
        if digit and not char and not chinese:
            generate_string = number
        elif char and not digit and not chinese:
            generate_string = english
        elif chinese and not digit and not char:
            generate_string = word

        # 2.随机两种
        elif digit and char and not chinese:
            generate_string = "".join(random.sample(number + english, length))
        elif digit and chinese and not char:
            generate_string = "".join(random.sample(number + word, length))
        elif char and chinese and not digit:
            generate_string = "".join(random.sample(english + word, length))

        # 3.随机三种
        elif digit and char and chinese:
            generate_string = "".join(random.sample(number + word + english, length))

        # 默认
        else:
            generate_string = number

        return generate_string[::-1]

    def generate_datetime(
            self,
            year: int = 0,
            month: int = 0,
            day: int = 0,
            hour: int = 0,
            minute: int = 0,
            second: int = 0,
            fmt: Optional[Union[int, str]] = None,
            is_microsecond: bool = False,
            base_datetime: Optional[datetime] = None,
    ) -> Union[datetime, str]:
        """
        根据基准日期时间自定义修改年、月、日、时、分、秒和格式

        :param year: 非必填项，年份偏移量，正数为向后、负数为向前，默认0
        :param month: 非必填项，月份偏移量，默认0
        :param day: 非必填项，日份偏移量，默认0
        :param hour: 非必填项，小时偏移量，默认0
        :param minute: 非必填项，分钟偏移量，默认0
        :param second: 非必填项，秒数偏移量，默认0
        :param fmt: 非必填项，输出格式；可为formats字段中的键或自定义格式串，默认不格式化
        :param is_microsecond: 非必填项，是否保留微秒，默认 False 时清零微秒
        :param base_datetime: 非必填项，基准日期时间，默认取当前时间
        :return: 未指定fmt时返回datetime对象；指定fmt时返回格式化后的字符串，默认YYYY-MM-DD HH:MM:SS
        """
        current_datetime = base_datetime if base_datetime is not None else datetime.now()
        if not is_microsecond:
            current_datetime = current_datetime.replace(microsecond=0)

        # 计算偏移量
        current_datetime = current_datetime + relativedelta(**{
            "years": year, "months": month, "days": day,
            "hours": hour, "minutes": minute, "seconds": second
        })

        # 格式化
        if fmt:
            if fmt not in (23, 33, 43, 53):
                current_datetime = current_datetime.strftime(self.formats.get(fmt, fmt))
            else:
                current_datetime = current_datetime.strftime(
                    self.formats.get(fmt, fmt).encode("unicode_escape").decode('utf-8')
                ).encode("utf-8").decode("unicode_escape")

        return current_datetime

    def generate_pinyin(self, chars: str = "你好", splitter: str = "", convert: Literal["lower", "upper", "capitalize"] = "lower"):
        """
        将中文文本转换为拼音(暂不支持多音字消歧)

        :param chars: 必填项，待转换的中文字符串
        :param splitter: 非必填项，拼音音节之间的分隔符，默认空字符串
        :param convert: 非必填项，大小写形式，默认lower，可选lower、upper、capitalize
        :return: 转换后的拼音字符串。
        """
        return self.pinyin.get_pinyin(chars=chars, splitter=splitter, convert=convert)

    def generate_information(self, minAge: int = 18, maxAge: int = 65, convert: Literal["lower", "upper", "capitalize"] = "upper"):
        """
        生成随机一套关联的个人测试信息(姓名、身份证、银行卡、联系方式等)

        :param minAge: 非必填项，身份证对应最小年龄，默认18
        :param maxAge: 非必填项，身份证对应最大年龄，默认65
        :param convert: 非必填项，姓名拼音的大小写形式，默认upper，可选lower、upper、capitalize
        :return: 包含 name、alias、age、gender、ssn、card、phone、email、address 等字段的字典
        """
        ident_card_name: str = self.generate_name()
        ident_card_number: str = self.generate_ident_card_number_condition(minAge, maxAge)
        ident_card_gender: str = self.generate_ident_card_gender(ident_card_number)
        ident_card_birthday: str = self.generate_ident_card_birthday(ident_card_number)
        birthday = datetime.strptime(ident_card_birthday, "%Y%m%d").date()
        today = datetime.now().date()
        ident_card_age = today.year - birthday.year - ((today.month, today.day) < (birthday.month, birthday.day))
        bank_card_name: str = self.generate_bank_account_number()
        resp: dict = {
            "name": ident_card_name,
            "alias": self.generate_pinyin(chars=ident_card_name, convert=convert),
            "age": str(ident_card_age),
            "gender": ident_card_gender,
            "ssn": ident_card_number,
            "card": bank_card_name,
            "phone": self.generate_phone(),
            "email": self.generate_email(),
            "country": self.generate_country(),
            "province": self.generate_province(),
            "city": self.generate_city(),
            "district": self.generate_district(),
            "address": self.generate_address(),
            "company": self.generate_company(),
            "company_address": self.generate_address(),
            "job": self.generate_job(),
            "birthday1": ident_card_birthday,
            "birthday2": ident_card_birthday[:4] + "-" + ident_card_birthday[4:-2] + "-" + ident_card_birthday[-2:],
        }
        return resp

    def generate_global_serial_number(self, channel_no: str = "300103"):
        """
        生成28位全局流水号，由年月日 + 6位渠道号 + 时分秒 + 随机数组成。
        :param channel_no: 渠道号
        :return:
        """
        stamp = self.generate_datetime(fmt=51, is_microsecond=True)
        date_str, time_str, mico_str = stamp[:8], stamp[8:14], stamp[-6:]
        g1 = date_str + str(channel_no) + time_str + "00" + mico_str
        return g1

    def generate_global_serial_numbers(self, channel_no: str = "300103", count: int = 3):
        """
        生成多个28位全局流水号(默认3个)，由年月日 + 6位渠道号 + 时分秒 + 随机数组成。
        :param channel_no: 渠道号
        :param count: 生成数量
        :return:
        """
        serial_numbers: List[str] = []
        for i in range(count):
            stamp = self.generate_datetime(fmt=51, is_microsecond=True)
            date_str, time_str, mico_str = stamp[:8], stamp[8:14], stamp[-6:]
            serial_number = date_str + str(channel_no) + time_str + f"0{i}" + mico_str
            serial_numbers.append(serial_number)
        return serial_numbers

    @classmethod
    def generate_uuid(cls):
        """
        生成随机标准UUID4字符串

        :return: 形如 xxxxxxxx-xxxx-xxxx-xxxx-xxxxxxxxxxxx
        """
        return uuid.uuid4().__str__()

    @classmethod
    def generate_timestamp(cls):
        """
        生成当前时间的微秒级时间戳

        :return: 自1970-01-01起算的整数时间戳(微秒精度)
        """
        now = datetime.now(timezone.utc)
        timestamp = (now - datetime(1970, 1, 1, tzinfo=timezone.utc)).total_seconds() * 1000000
        return int(timestamp)

    @classmethod
    def generate_seconds_until_24h(cls, hour: int = 23, minute: int = 59, second: int = 59):
        """
        计算距离指定的时分秒还剩下多少秒
        如果当前时间已过该时间点，则自动顺延到第二天同一时间
        适用于每日固定时间点的倒计时、定时任务计算

        :param hour: 小时
        :param minute: 分钟
        :param second: 秒
        :return: 距离目标时间点的剩余秒数(永远为正整数)
        """
        now = datetime.now()
        midnight = now.replace(hour=hour, minute=minute, second=second, microsecond=0)
        if now >= midnight:
            midnight += timedelta(days=1)
        delta = midnight - now
        return int(delta.total_seconds())

    @classmethod
    def generate_seconds_until(cls, year: int = 0, month: int = 0, day: int = 0, hour: int = 0, minute: int = 0, second: int = 0) -> int:
        """
        基于当前时间，计算增加指定偏移量后的目标时间，返回剩余秒数
        支持年、月、日、时、分、秒偏移，如果目标时间早于当前时间，则返回0

        :param year: 非必填项，目标时间年份偏移量，默认0
        :param month: 非必填项，目标时间月份偏移量，默认0
        :param day: 非必填项，目标时间日份偏移量，默认0
        :param hour: 非必填项，目标时间小时偏移量，默认0
        :param minute: 非必填项，目标时间分钟偏移量，默认0
        :param second: 非必填项，目标时间秒数偏移量，默认0
        :return: 剩余秒数；若目标时间不晚于当前时间则返回0
        """
        # 当前时间
        current_datetime: datetime = datetime.now()
        target_datetime: datetime = current_datetime
        # 时间偏移
        target_datetime = target_datetime + relativedelta(**{
            "years": year, "months": month, "days": day,
            "hours": hour, "minutes": minute, "seconds": second
        })
        # 计算时间差
        time_difference: timedelta = target_datetime - current_datetime
        total_seconds: int = int(time_difference.total_seconds())
        return total_seconds if total_seconds > 0 else 0


GENERATE = GenerateUtils()

if __name__ == '__main__':
    vd = GenerateUtils()
    # print("国家：", vd.generate_country())
    # print("地址：", vd.generate_address())
    # print("姓名：", vd.generate_name())
    # print("银行卡号：", vd.generate_bank_account_number())
    # print("身份证号码：", vd.generate_ident_card_number())
    # print("身份证号码：", vd.generate_ident_card_number_condition(1, 10))
    # print("身份证生日：", vd.generate_ident_card_birthday(idn))
    # print("身份证性别：", vd.generate_ident_card_gender(idn))
    # print("周号：", vd.generate_week_name())
    # print("周数：", vd.generate_week_number())
    # print("天：", vd.generate_day())
    # print("上午或下午：", vd.generate_am_or_pm())
    # print("反射：", vd.generate_invoke(func_name="ssn"))
    # print("反射：", vd.generate_invoke(func_name="ssn", func_args={"min_age": 18, "max_age": 18}))
    # print("反射：", vd.generate_invoke(func_name="profile", func_args={"fields": None, "sex": "F"}))
    # print("反射：", vd.generate_invoke(func_name="simple_profile", func_args={"sex": "M"}))
    # print("个人档案：", vd.generate_invoke(func_name="profile"))
    # print("个人档案：", vd.generate_information())
    print("时间：", vd.generate_datetime(fmt=17, is_microsecond=True))
    # print("时间：", vd.generate_datetime(fmt=11))
    # print("时间：", vd.generate_datetime(fmt=21))
    # print("时间：", vd.generate_datetime(fmt=31))
    # print("时间：", vd.generate_datetime(fmt=41))
    # print("时间：", vd.generate_datetime(fmt="%Y----%m"))
    # print("时间：", vd.generate_datetime(year=int("-1"), fmt=23))
    # print("时间：", vd.generate_datetime(fmt="%Y----%23"))
    # print("时间戳：", vd.generate_timestamp())
    # print("拼音：", vd.generate_pinyin("上海银行"))
    # print("拼音：", vd.generate_pinyin("上海银行", splitter="-"))
    # print("拼音：", vd.generate_pinyin("上海银行", splitter="-", convert="upper"))
    # print(vd.generate_string(length=10))
    # print(vd.generate_string(length=10, char=True))
    # print(vd.generate_string(length=10, chinese=True))
    # print(vd.generate_string(length=10, digit=True))
    # print(vd.generate_string(length=10, char=True, chinese=True, digit=True))
    # print(vd.generate_random_int(1, 20))
    # print(vd.generate_global_serial_number())
    # print(vd.generate_global_serial_number())
    # print(vd.generate_seconds_until_22h())
    # print(vd.generate_seconds_until())
    # print(vd.generate_seconds_until(minute=3, second=59))
